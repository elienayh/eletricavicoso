'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Upload, Trash2, UserPlus, Check, Shield, Globe, Building2 } from 'lucide-react'
import { MigrationNotice } from '@/components/MigrationNotice'
import { WorkshopBrand } from '@/components/WorkshopBrand'
import type { WorkshopConfig } from '@/lib/config'
import {
  formatDate,
  ROLE_LABEL,
  ROLE_OPTIONS,
  sanitizeLogoUrl,
  type AppRole,
} from '@/lib/format'
import type { LandingPageConfig } from '@/lib/landing'
import { supabaseBrowser } from '@/lib/supabase/client'
import { LandingCmsEditor } from './LandingCmsEditor'

interface PerfilItem {
  id: string
  nome: string | null
  email: string | null
  role: AppRole
  ativo: boolean
  created_at: string
}

interface ConviteItem {
  email: string
  nome: string
  role: AppRole
  ativo: boolean
  created_at: string
}

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Formato de imagem inválido.'))
      img.onload = () => {
        const maxSide = 256
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Erro ao processar imagem.'))
          return
        }
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/png'))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export function ConfiguracoesClient({
  currentUserId,
  role,
  initialConfig,
  migrationMissing,
  initialLanding,
  landingMigrationMissing,
  initialPerfis,
  initialConvites,
}: {
  currentUserId: string
  role: AppRole
  initialConfig: WorkshopConfig
  migrationMissing: boolean
  initialLanding: LandingPageConfig
  landingMigrationMissing: boolean
  initialPerfis: PerfilItem[]
  initialConvites: ConviteItem[]
}) {
  const router = useRouter()
  const isAdmin = role === 'admin'
  const [aba, setAba] = useState<'oficina' | 'pagina_inicial'>('oficina')

  const [nomeOficina, setNomeOficina] = useState(initialConfig.nome_oficina)
  const [subtitulo, setSubtitulo] = useState(initialConfig.subtitulo)
  const [logoUrl, setLogoUrl] = useState(initialConfig.logo_url ?? '')
  const [cnpjCpf, setCnpjCpf] = useState(initialConfig.cnpj_cpf ?? '')
  const [telefone, setTelefone] = useState(initialConfig.telefone ?? '')
  const [emailOficina, setEmailOficina] = useState(initialConfig.email ?? '')
  const [endereco, setEndereco] = useState(initialConfig.endereco ?? '')
  const [garantiaDias, setGarantiaDias] = useState(String(initialConfig.garantia_padrao_dias ?? 90))
  const [mensagemOs, setMensagemOs] = useState(initialConfig.mensagem_os ?? '')

  const [perfis, setPerfis] = useState<PerfilItem[]>(initialPerfis)
  const [convites, setConvites] = useState<ConviteItem[]>(initialConvites)

  const [funcNome, setFuncNome] = useState('')
  const [funcEmail, setFuncEmail] = useState('')
  const [funcRole, setFuncRole] = useState<AppRole>('atendente')
  const [funcAtivo, setFuncAtivo] = useState(true)

  const [salvandoConfig, setSalvandoConfig] = useState(false)
  const [salvandoEquipe, setSalvandoEquipe] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)

  const logoPreview = sanitizeLogoUrl(logoUrl)

  async function onUploadLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setErro(null)
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErro('Envie uma imagem PNG, JPG ou WebP para a logo.')
      return
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file)
      setLogoUrl(dataUrl)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha ao carregar imagem.')
    }
  }

  async function salvarConfig(e: React.FormEvent) {
    e.preventDefault()
    if (!isAdmin) return
    setSalvandoConfig(true)
    setErro(null)
    setSucesso(null)

    const logoValida = logoUrl.trim() ? sanitizeLogoUrl(logoUrl) : null
    if (logoUrl.trim() && !logoValida) {
      setSalvandoConfig(false)
      setErro('Informe uma URL https://, um caminho local /logo-ev.png ou envie uma imagem.')
      return
    }

    const { error } = await supabaseBrowser()
      .from('configuracoes_oficina')
      .upsert(
        {
          id: 1,
          nome_oficina: nomeOficina.trim() || 'Elétrica Viçoso',
          subtitulo: subtitulo.trim() || 'Gestão da oficina',
          logo_url: logoValida,
          cnpj_cpf: cnpjCpf.trim() || null,
          telefone: telefone.trim() || null,
          email: emailOficina.trim() || null,
          endereco: endereco.trim() || null,
          garantia_padrao_dias: Math.max(0, Number.parseInt(garantiaDias || '90', 10) || 0),
          mensagem_os: mensagemOs.trim() || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )

    setSalvandoConfig(false)
    if (error) {
      setErro(error.message)
      return
    }

    setSucesso('Configurações da oficina salvas no Supabase.')
    router.refresh()
  }

  async function cadastrarFuncionario(e: React.FormEvent) {
    e.preventDefault()
    if (!isAdmin) return
    const emailNorm = funcEmail.trim().toLowerCase()
    if (!funcNome.trim() || !emailNorm) return

    setSalvandoEquipe(true)
    setErro(null)
    setSucesso(null)

    const supabase = supabaseBrowser()

    const existente = perfis.find((p) => p.email?.toLowerCase() === emailNorm)
    if (existente) {
      const { data, error } = await supabase
        .from('profiles')
        .update({
          nome: funcNome.trim(),
          role: funcRole,
          ativo: funcAtivo,
        })
        .eq('id', existente.id)
        .select('id, nome, email, role, ativo, created_at')
        .single()
      setSalvandoEquipe(false)
      if (error) {
        setErro(error.message)
        return
      }
      setPerfis((prev) => prev.map((p) => (p.id === existente.id ? data : p)))
      setFuncNome('')
      setFuncEmail('')
      setSucesso('Cadastro do funcionário atualizado na conta existente.')
      router.refresh()
      return
    }

    const { data, error } = await supabase
      .from('funcionarios_convites')
      .upsert(
        {
          email: emailNorm,
          nome: funcNome.trim(),
          role: funcRole,
          ativo: funcAtivo,
          criado_por: currentUserId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'email' }
      )
      .select('email, nome, role, ativo, created_at')
      .single()

    setSalvandoEquipe(false)
    if (error) {
      setErro(error.message)
      return
    }

    setConvites((prev) => [data, ...prev.filter((c) => c.email !== emailNorm)])
    setFuncNome('')
    setFuncEmail('')
    setFuncRole('atendente')
    setFuncAtivo(true)
    setSucesso(
      'Funcionário pré-cadastrado. Quando ele entrar com este e-mail Google, o perfil será aplicado automaticamente.'
    )
    router.refresh()
  }

  async function atualizarPerfil(
    perfilId: string,
    patch: Partial<Pick<PerfilItem, 'nome' | 'role' | 'ativo'>>
  ) {
    if (!isAdmin) return
    if (perfilId === currentUserId && patch.ativo === false) {
      setErro('Você não pode desativar o próprio acesso administrador ativo.')
      return
    }
    setSalvandoEquipe(true)
    setErro(null)
    setSucesso(null)

    const { data, error } = await supabaseBrowser()
      .from('profiles')
      .update(patch)
      .eq('id', perfilId)
      .select('id, nome, email, role, ativo, created_at')
      .single()

    setSalvandoEquipe(false)
    if (error) {
      setErro(error.message)
      return
    }

    setPerfis((prev) => prev.map((p) => (p.id === perfilId ? data : p)))
    setSucesso('Permissões do funcionário atualizadas.')
    router.refresh()
  }

  async function atualizarConvite(
    email: string,
    patch: Partial<Pick<ConviteItem, 'role' | 'ativo'>>
  ) {
    if (!isAdmin) return
    setSalvandoEquipe(true)
    setErro(null)

    const { data, error } = await supabaseBrowser()
      .from('funcionarios_convites')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('email', email)
      .select('email, nome, role, ativo, created_at')
      .single()

    setSalvandoEquipe(false)
    if (error) {
      setErro(error.message)
      return
    }
    setConvites((prev) => prev.map((c) => (c.email === email ? data : c)))
    router.refresh()
  }

  async function removerConvite(email: string) {
    if (!isAdmin) return
    setSalvandoEquipe(true)
    setErro(null)
    const { error } = await supabaseBrowser()
      .from('funcionarios_convites')
      .delete()
      .eq('email', email)
    setSalvandoEquipe(false)
    if (error) {
      setErro(error.message)
      return
    }
    setConvites((prev) => prev.filter((c) => c.email !== email))
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-slate-100">
            Configurações
          </h1>
          <p className="mt-1 text-sm text-ink/70 dark:text-slate-400">
            Identidade da oficina, controle de acesso da equipe e conteúdo da página inicial pública.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Seções de configuração"
          className="inline-flex items-center gap-1 rounded-xl border border-steel bg-white p-1 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'oficina'}
            onClick={() => setAba('oficina')}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-medium whitespace-nowrap transition ${
              aba === 'oficina'
                ? 'bg-petrol text-white shadow-xs'
                : 'text-ink/70 hover:text-ink dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Building2 size={14} aria-hidden="true" />
            Oficina &amp; Equipe
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'pagina_inicial'}
            onClick={() => setAba('pagina_inicial')}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-medium whitespace-nowrap transition ${
              aba === 'pagina_inicial'
                ? 'bg-petrol text-white shadow-xs'
                : 'text-ink/70 hover:text-ink dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Globe size={14} aria-hidden="true" />
            Página Inicial
          </button>
        </div>
      </header>

      {!isAdmin && (
        <div className="flex items-center gap-2.5 rounded-xl border border-steel bg-white px-4 py-3 text-sm text-ink/80 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <Shield size={16} className="shrink-0 text-petrol dark:text-sky-400" aria-hidden="true" />
          <span>
            Seu perfil atual é <strong>{ROLE_LABEL[role]}</strong>. Apenas administradores podem alterar configurações da oficina, página inicial e permissões.
          </span>
        </div>
      )}

      {aba === 'pagina_inicial' ? (
        <LandingCmsEditor
          isAdmin={isAdmin}
          initialLanding={initialLanding}
          migrationMissing={landingMigrationMissing}
        />
      ) : (
        <div className="space-y-8">
          {migrationMissing && <MigrationNotice tabela="configuracoes_oficina / funcionarios_convites" />}

      {erro && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
        >
          {erro}
        </p>
      )}
      {sucesso && (
        <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200">
          <Check size={16} aria-hidden="true" />
          {sucesso}
        </p>
      )}

      <form
        onSubmit={salvarConfig}
        className="space-y-6 rounded-xl border border-steel bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-steel pb-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-ink dark:text-slate-100">
              Dados e identidade da oficina
            </h2>
            <p className="mt-0.5 text-xs text-ink/65 dark:text-slate-400">
              Aplicado no menu lateral, tela de login e impressão das ordens de serviço.
            </p>
          </div>
          <div className="rounded-lg border border-steel bg-slate-900 px-3.5 py-2 dark:border-slate-700 dark:bg-slate-950">
            <WorkshopBrand nome={nomeOficina || 'Elétrica Viçoso'} logoUrl={logoPreview} dark />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-sm">
            <span className="font-medium text-ink dark:text-slate-200">Nome da oficina *</span>
            <input
              type="text"
              required
              disabled={!isAdmin || migrationMissing}
              value={nomeOficina}
              onChange={(e) => setNomeOficina(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-ink dark:text-slate-200">Subtítulo / Slogan</span>
            <input
              type="text"
              disabled={!isAdmin || migrationMissing}
              value={subtitulo}
              onChange={(e) => setSubtitulo(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-ink dark:text-slate-200">Garantia padrão (dias)</span>
            <input
              type="number"
              min={0}
              disabled={!isAdmin || migrationMissing}
              value={garantiaDias}
              onChange={(e) => setGarantiaDias(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[1fr_auto]">
          <label className="block text-sm">
            <span className="font-medium text-ink dark:text-slate-200">
              Logo (padrão /logo-ev.png, URL https:// ou arquivo enviado)
            </span>
            <input
              type="text"
              disabled={!isAdmin || migrationMissing}
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="/logo-ev.png ou https://..."
              className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
            />
          </label>
          {isAdmin && !migrationMissing && (
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-steel bg-white px-4 text-sm font-medium text-ink transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-sky-400">
                <Upload size={15} aria-hidden="true" />
                Enviar logo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={onUploadLogo}
                  className="sr-only"
                />
              </label>
              {logoUrl !== '/logo-ev.png' && (
                <button
                  type="button"
                  onClick={() => setLogoUrl('/logo-ev.png')}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-steel bg-white px-3 text-sm font-medium text-petrol transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400"
                >
                  Usar logo EV
                </button>
              )}
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl('')}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-steel px-3 text-sm text-red-700 transition hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Remover
                </button>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-sm">
            <span className="font-medium text-ink dark:text-slate-200">CNPJ / CPF</span>
            <input
              type="text"
              disabled={!isAdmin || migrationMissing}
              value={cnpjCpf}
              onChange={(e) => setCnpjCpf(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-ink dark:text-slate-200">Telefone / WhatsApp</span>
            <input
              type="text"
              disabled={!isAdmin || migrationMissing}
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-ink dark:text-slate-200">E-mail de contato</span>
            <input
              type="email"
              disabled={!isAdmin || migrationMissing}
              value={emailOficina}
              onChange={(e) => setEmailOficina(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
            />
          </label>
          <label className="block text-sm sm:col-span-2 lg:col-span-3">
            <span className="font-medium text-ink dark:text-slate-200">Endereço completo</span>
            <input
              type="text"
              disabled={!isAdmin || migrationMissing}
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
            />
          </label>
          <label className="block text-sm sm:col-span-2 lg:col-span-3">
            <span className="font-medium text-ink dark:text-slate-200">
              Observação padrão na impressão da OS
            </span>
            <textarea
              rows={2}
              disabled={!isAdmin || migrationMissing}
              value={mensagemOs}
              onChange={(e) => setMensagemOs(e.target.value)}
              placeholder="Ex: Prazo para retirada após conclusão: 30 dias. Garantia válida mediante apresentação da OS."
              className="mt-1 w-full rounded-lg border border-steel bg-white px-3 py-2 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
            />
          </label>
        </div>

        {isAdmin && !migrationMissing && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={salvandoConfig}
              className="h-10 rounded-lg bg-petrol px-5 text-sm font-medium text-white shadow-xs transition hover:bg-petrol-dark disabled:opacity-60"
            >
              {salvandoConfig ? 'Salvando…' : 'Salvar dados da oficina'}
            </button>
          </div>
        )}
      </form>

      <section className="space-y-6 rounded-xl border border-steel bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-semibold text-ink dark:text-slate-100">
            Funcionários e perfis de acesso
          </h2>
          <p className="mt-0.5 text-xs text-ink/65 dark:text-slate-400">
            Cadastre novos colaboradores pelo e-mail Google ou ajuste cargos e liberações de contas existentes.
          </p>
        </div>

        {isAdmin && !migrationMissing && (
          <form
            onSubmit={cadastrarFuncionario}
            className="grid grid-cols-1 items-end gap-3 rounded-lg border border-steel bg-paper/50 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_190px_auto_auto] dark:border-slate-800 dark:bg-slate-800/50"
          >
            <label className="block text-xs">
              <span className="font-medium text-ink dark:text-slate-200">Nome do funcionário *</span>
              <input
                type="text"
                required
                value={funcNome}
                onChange={(e) => setFuncNome(e.target.value)}
                placeholder="Ex: João Silva"
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-ink dark:text-slate-200">E-mail Google *</span>
              <input
                type="email"
                required
                value={funcEmail}
                onChange={(e) => setFuncEmail(e.target.value)}
                placeholder="funcionario@gmail.com"
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-ink dark:text-slate-200">Perfil de acesso</span>
              <select
                value={funcRole}
                onChange={(e) => setFuncRole(e.target.value as AppRole)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex h-10 items-center gap-2 px-1 text-sm text-ink dark:text-slate-200">
              <input
                type="checkbox"
                checked={funcAtivo}
                onChange={(e) => setFuncAtivo(e.target.checked)}
                className="h-4 w-4 accent-petrol"
              />
              <span>Ativo</span>
            </label>
            <button
              type="submit"
              disabled={salvandoEquipe}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-petrol px-4 text-sm font-medium text-white whitespace-nowrap shadow-xs transition hover:bg-petrol-dark disabled:opacity-60"
            >
              <UserPlus size={15} aria-hidden="true" />
              Cadastrar
            </button>
          </form>
        )}

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-ink dark:text-slate-100">
            Contas registradas ({perfis.length})
          </h3>
          <div className="overflow-x-auto rounded-lg border border-steel dark:border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-steel bg-paper/60 text-xs text-ink/65 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Nome</th>
                  <th className="px-4 py-2.5 font-medium">E-mail</th>
                  <th className="px-4 py-2.5 font-medium">Perfil</th>
                  <th className="px-4 py-2.5 font-medium">Situação</th>
                  <th className="px-4 py-2.5 font-medium text-right">Desde</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                {perfis.map((p) => (
                  <tr key={p.id} className="hover:bg-paper/40 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-ink dark:text-slate-100">
                      {p.nome || 'Sem nome'}
                      {p.id === currentUserId ? ' (Você)' : ''}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink/75 dark:text-slate-400">
                      {p.email ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      {isAdmin ? (
                        <select
                          aria-label={`Perfil de ${p.nome || p.email}`}
                          value={p.role}
                          disabled={salvandoEquipe}
                          onChange={(e) =>
                            atualizarPerfil(p.id, { role: e.target.value as AppRole })
                          }
                          className="h-9 rounded-md border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        ROLE_LABEL[p.role]
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isAdmin ? (
                        <button
                          type="button"
                          disabled={salvandoEquipe || p.id === currentUserId}
                          onClick={() => atualizarPerfil(p.id, { ativo: !p.ativo })}
                          className={`h-8 rounded-md border px-3 text-xs font-medium transition disabled:opacity-50 ${
                            p.ativo
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60'
                              : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/60'
                          }`}
                        >
                          {p.ativo ? 'Ativo' : 'Aguardando liberação'}
                        </button>
                      ) : (
                        <span
                          className={
                            p.ativo
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {p.ativo ? 'Ativo' : 'Aguardando liberação'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-ink/65 dark:text-slate-400">
                      {formatDate(p.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {convites.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink dark:text-slate-100">
              Pré-cadastrados aguardando 1º login com Google ({convites.length})
            </h3>
            <div className="overflow-x-auto rounded-lg border border-steel dark:border-slate-800">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-steel bg-paper/60 text-xs text-ink/65 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Nome</th>
                    <th className="px-4 py-2.5 font-medium">E-mail Google</th>
                    <th className="px-4 py-2.5 font-medium">Perfil</th>
                    <th className="px-4 py-2.5 font-medium">Ativo no 1º acesso</th>
                    {isAdmin && <th className="px-4 py-2.5 text-right" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                  {convites.map((c) => (
                    <tr key={c.email} className="hover:bg-paper/40 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-medium text-ink dark:text-slate-100">
                        {c.nome}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-ink/75 dark:text-slate-400">
                        {c.email}
                      </td>
                      <td className="px-4 py-3">
                        {isAdmin ? (
                          <select
                            value={c.role}
                            disabled={salvandoEquipe}
                            onChange={(e) =>
                              atualizarConvite(c.email, { role: e.target.value as AppRole })
                            }
                            className="h-9 rounded-md border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          >
                            {ROLE_OPTIONS.map((r) => (
                              <option key={r.value} value={r.value}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          ROLE_LABEL[c.role]
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {isAdmin ? (
                          <button
                            type="button"
                            disabled={salvandoEquipe}
                            onClick={() => atualizarConvite(c.email, { ativo: !c.ativo })}
                            className="h-8 rounded-md border border-steel bg-white px-3 text-xs font-medium transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-400"
                          >
                            {c.ativo ? 'Sim' : 'Não'}
                          </button>
                        ) : c.ativo ? (
                          'Sim'
                        ) : (
                          'Não'
                        )}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => removerConvite(c.email)}
                            className="rounded p-1.5 text-ink/50 transition hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            aria-label={`Remover pré-cadastro ${c.email}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="border-t border-steel pt-4 dark:border-slate-800">
          <p className="text-xs font-semibold text-ink/70 dark:text-slate-300">
            Níveis de permissão
          </p>
          <ul className="mt-2 grid grid-cols-1 gap-2 text-xs text-ink/70 sm:grid-cols-2 lg:grid-cols-4 dark:text-slate-400">
            {ROLE_OPTIONS.map((r) => (
              <li
                key={r.value}
                className="rounded-lg border border-steel/80 bg-paper/40 p-3 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <p className="font-semibold text-ink dark:text-slate-100">{r.label}</p>
                <p className="mt-0.5">{r.desc}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
        </div>
      )}
    </div>
  )
}
