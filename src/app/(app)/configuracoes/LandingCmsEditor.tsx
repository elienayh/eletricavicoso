'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { MigrationNotice } from '@/components/MigrationNotice'
import { maskCep, maskCpfCnpj, maskPhone } from '@/lib/format'
import {
  DEFAULT_GOOGLE_MAPS_EMBED,
  DEFAULT_LANDING_CONFIG,
  sanitizeMapsEmbedUrl,
  SERVICE_ICON_OPTIONS,
  type LandingPageConfig,
  type LandingServiceIcon,
  type LandingServiceItem,
} from '@/lib/landing'
import { supabaseBrowser } from '@/lib/supabase/client'

export function LandingCmsEditor({
  isAdmin,
  initialLanding,
  migrationMissing,
}: {
  isAdmin: boolean
  initialLanding: LandingPageConfig
  migrationMissing: boolean
}) {
  const router = useRouter()

  const [heroTitulo, setHeroTitulo] = useState(initialLanding.hero_titulo)
  const [heroSubtitulo, setHeroSubtitulo] = useState(initialLanding.hero_subtitulo)
  const [heroCtaTexto, setHeroCtaTexto] = useState(initialLanding.hero_cta_texto)
  const [heroCtaSecTexto, setHeroCtaSecTexto] = useState(initialLanding.hero_cta_secundario_texto)

  const [servicos, setServicos] = useState<LandingServiceItem[]>(initialLanding.servicos_itens)

  const [anoFundacao, setAnoFundacao] = useState(String(initialLanding.ano_fundacao))
  const [sobreTitulo, setSobreTitulo] = useState(initialLanding.sobre_titulo)
  const [sobreTexto, setSobreTexto] = useState(initialLanding.sobre_texto)

  const [razaoSocial, setRazaoSocial] = useState(initialLanding.razao_social)
  const [cnpj, setCnpj] = useState(initialLanding.cnpj)
  const [telefone, setTelefone] = useState(initialLanding.telefone)
  const [whatsappNumero, setWhatsappNumero] = useState(initialLanding.whatsapp_numero)
  const [endereco, setEndereco] = useState(initialLanding.endereco)
  const [cep, setCep] = useState(initialLanding.cep)
  const [horarioAtendimento, setHorarioAtendimento] = useState(initialLanding.horario_atendimento)
  const [mapsUrl, setMapsUrl] = useState(initialLanding.google_maps_embed_url)

  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)

  const bloqueado = !isAdmin || migrationMissing

  function restaurarPadraoMotores() {
    setHeroTitulo(DEFAULT_LANDING_CONFIG.hero_titulo)
    setHeroSubtitulo(DEFAULT_LANDING_CONFIG.hero_subtitulo)
    setHeroCtaTexto(DEFAULT_LANDING_CONFIG.hero_cta_texto)
    setHeroCtaSecTexto(DEFAULT_LANDING_CONFIG.hero_cta_secundario_texto)
    setServicos(DEFAULT_LANDING_CONFIG.servicos_itens)
    setSobreTitulo(DEFAULT_LANDING_CONFIG.sobre_titulo)
    setSobreTexto(DEFAULT_LANDING_CONFIG.sobre_texto)
    setSucesso('Textos padrão de motores e serviços carregados no formulário. Clique em "Salvar Página Inicial" para publicar.')
    setErro(null)
  }

  function adicionarServico() {
    setServicos((prev) => [
      ...prev,
      {
        id: `servico-${Date.now()}`,
        icone: 'zap',
        titulo: '',
        descricao: '',
      },
    ])
  }

  function atualizarServico(idx: number, patch: Partial<LandingServiceItem>) {
    setServicos((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)))
  }

  function moverServico(idx: number, delta: -1 | 1) {
    const destino = idx + delta
    if (destino < 0 || destino >= servicos.length) return
    setServicos((prev) => {
      const copia = [...prev]
      const [item] = copia.splice(idx, 1)
      copia.splice(destino, 0, item)
      return copia
    })
  }

  function removerServico(idx: number) {
    if (servicos.length <= 1) {
      setErro('Mantenha pelo menos 1 serviço ou categoria na página inicial.')
      return
    }
    setServicos((prev) => prev.filter((_, i) => i !== idx))
  }

  async function salvarLanding(e: React.FormEvent) {
    e.preventDefault()
    if (bloqueado) return
    setErro(null)
    setSucesso(null)

    const servicosValidos = servicos
      .map((s, idx) => ({
        id: s.id || `servico-${idx + 1}`,
        icone: s.icone,
        titulo: s.titulo.trim(),
        descricao: s.descricao.trim(),
      }))
      .filter((s) => s.titulo.length > 0)

    if (servicosValidos.length === 0) {
      setErro('Informe o título de pelo menos um serviço ou categoria de produto.')
      return
    }

    const ano = Math.min(
      2100,
      Math.max(1900, Number.parseInt(anoFundacao || '2010', 10) || 2010)
    )
    const mapsSanitizado = sanitizeMapsEmbedUrl(mapsUrl)
    setMapsUrl(mapsSanitizado)

    setSalvando(true)
    const { error } = await supabaseBrowser()
      .from('landing_page_config')
      .upsert(
        {
          id: 1,
          hero_titulo: heroTitulo.trim(),
          hero_subtitulo: heroSubtitulo.trim(),
          hero_cta_texto: heroCtaTexto.trim() || 'Solicitar orçamento no WhatsApp',
          hero_cta_secundario_texto:
            heroCtaSecTexto.trim() || 'Conheça nossos serviços',
          servicos_itens: servicosValidos,
          ano_fundacao: ano,
          sobre_titulo: sobreTitulo.trim(),
          sobre_texto: sobreTexto.trim(),
          razao_social: razaoSocial.trim() || 'Eliabe Toledo Viçoso',
          cnpj: cnpj.trim() || '11.493.276/0001-75',
          telefone: telefone.trim() || '(32) 3746-2264',
          whatsapp_numero: whatsappNumero.trim() || '3237462264',
          endereco: endereco.trim() || 'Rua José Grillo, 511 – Centro, Espera Feliz – MG',
          cep: cep.trim() || '36830-000',
          horario_atendimento:
            horarioAtendimento.trim() ||
            'Segunda a sexta: 07h30 às 18h00 · Sábado: 07h30 às 12h00',
          google_maps_embed_url: mapsSanitizado,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )

    setSalvando(false)
    if (error) {
      setErro(error.message)
      return
    }

    setSucesso('Página Inicial atualizada com sucesso! Clique em "Visualizar Página" para conferir.')
    router.refresh()
  }

  return (
    <div className="space-y-6">
      {migrationMissing && (
        <MigrationNotice
          tabela="landing_page_config"
          arquivo="supabase/migrations/0005_landing_page_cms.sql"
        />
      )}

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

      <form onSubmit={salvarLanding} className="space-y-6">
        {/* Cabeçalho com botão Visualizar Página */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-steel bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-semibold text-ink dark:text-slate-100">
              Editor da Página Inicial Pública (/)
            </h2>
            <p className="mt-0.5 text-xs text-ink/65 dark:text-slate-400">
              Altere textos do banner, cards de serviços, história e informações de contato exibidas aos visitantes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!bloqueado && (
              <button
                type="button"
                onClick={restaurarPadraoMotores}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-steel bg-white px-3.5 text-xs font-medium text-ink whitespace-nowrap transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RotateCcw size={14} aria-hidden="true" />
                Carregar texto padrão (Motores)
              </button>
            )}
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-petrol bg-white px-4 text-sm font-medium text-petrol whitespace-nowrap shadow-xs transition hover:bg-paper dark:border-sky-500 dark:bg-slate-800 dark:text-sky-400 dark:hover:bg-slate-700"
            >
              <ExternalLink size={15} aria-hidden="true" />
              Visualizar Página
            </a>
          </div>
        </section>

        {/* 1. Banner Principal (Hero) */}
        <section className="space-y-4 rounded-xl border border-steel bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-steel pb-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-ink dark:text-slate-100">
              Banner Principal (Hero)
            </h3>
            <p className="text-xs text-ink/65 dark:text-slate-400">
              Primeira seção exibida ao visitante na entrada do site.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block text-sm md:col-span-2">
              <span className="font-medium text-ink dark:text-slate-200">Título principal *</span>
              <input
                type="text"
                required
                disabled={bloqueado}
                value={heroTitulo}
                onChange={(e) => setHeroTitulo(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <label className="block text-sm md:col-span-2">
              <span className="font-medium text-ink dark:text-slate-200">Subtítulo *</span>
              <textarea
                rows={2}
                required
                disabled={bloqueado}
                value={heroSubtitulo}
                onChange={(e) => setHeroSubtitulo(e.target.value)}
                className="mt-1 w-full rounded-lg border border-steel bg-white px-3 py-2 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-ink dark:text-slate-200">
                Texto do botão principal (CTA WhatsApp)
              </span>
              <input
                type="text"
                required
                disabled={bloqueado}
                value={heroCtaTexto}
                onChange={(e) => setHeroCtaTexto(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-ink dark:text-slate-200">
                Texto do botão secundário
              </span>
              <input
                type="text"
                required
                disabled={bloqueado}
                value={heroCtaSecTexto}
                onChange={(e) => setHeroCtaSecTexto(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>
          </div>
        </section>

        {/* 2. Lista de Serviços e Produtos */}
        <section className="space-y-4 rounded-xl border border-steel bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-steel pb-3 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-ink dark:text-slate-100">
                Serviços e Categorias de Produtos ({servicos.length})
              </h3>
              <p className="text-xs text-ink/65 dark:text-slate-400">
                Adicione, edite, reordene ou remova os cards exibidos na seção de serviços.
              </p>
            </div>
            {!bloqueado && (
              <button
                type="button"
                onClick={adicionarServico}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel bg-white px-3 text-xs font-medium text-ink transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-sky-400"
              >
                <Plus size={14} aria-hidden="true" />
                Adicionar card
              </button>
            )}
          </div>

          <div className="space-y-3">
            {servicos.map((item, idx) => (
              <div
                key={item.id}
                className="grid grid-cols-1 gap-3 rounded-xl border border-steel bg-paper/40 p-4 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="md:col-span-3">
                  <label className="block text-xs">
                    <span className="font-medium text-ink dark:text-slate-200">Ícone</span>
                    <select
                      disabled={bloqueado}
                      value={item.icone}
                      onChange={(e) =>
                        atualizarServico(idx, { icone: e.target.value as LandingServiceIcon })
                      }
                      className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {SERVICE_ICON_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="md:col-span-7">
                  <label className="block text-xs">
                    <span className="font-medium text-ink dark:text-slate-200">Título *</span>
                    <input
                      type="text"
                      required
                      disabled={bloqueado}
                      value={item.titulo}
                      onChange={(e) => atualizarServico(idx, { titulo: e.target.value })}
                      placeholder="Ex: Materiais Elétricos"
                      className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </label>
                </div>

                <div className="flex items-end justify-end gap-1 md:col-span-2">
                  {!bloqueado && (
                    <>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moverServico(idx, -1)}
                        title="Mover para cima"
                        aria-label={`Mover ${item.titulo || 'item'} para cima`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-steel bg-white text-ink/70 hover:border-petrol disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === servicos.length - 1}
                        onClick={() => moverServico(idx, 1)}
                        title="Mover para baixo"
                        aria-label={`Mover ${item.titulo || 'item'} para baixo`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-steel bg-white text-ink/70 hover:border-petrol disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removerServico(idx)}
                        title="Remover card"
                        aria-label={`Remover ${item.titulo || 'item'}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-steel bg-white text-red-600 hover:bg-red-50 dark:border-slate-700 dark:bg-slate-800 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>

                <div className="md:col-span-12">
                  <label className="block text-xs">
                    <span className="font-medium text-ink dark:text-slate-200">Descrição *</span>
                    <textarea
                      rows={2}
                      required
                      disabled={bloqueado}
                      value={item.descricao}
                      onChange={(e) => atualizarServico(idx, { descricao: e.target.value })}
                      placeholder="Descreva os materiais ou serviços oferecidos…"
                      className="mt-1 w-full rounded-lg border border-steel bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Seção Sobre Nós */}
        <section className="space-y-4 rounded-xl border border-steel bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-steel pb-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-ink dark:text-slate-100">Sobre Nós</h3>
            <p className="text-xs text-ink/65 dark:text-slate-400">
              História da empresa, credibilidade e ano de fundação.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <label className="block text-sm md:col-span-3">
              <span className="font-medium text-ink dark:text-slate-200">Título da seção *</span>
              <input
                type="text"
                required
                disabled={bloqueado}
                value={sobreTitulo}
                onChange={(e) => setSobreTitulo(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-ink dark:text-slate-200">Ano de fundação *</span>
              <input
                type="number"
                min={1900}
                max={2100}
                required
                disabled={bloqueado}
                value={anoFundacao}
                onChange={(e) => setAnoFundacao(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <label className="block text-sm md:col-span-4">
              <span className="font-medium text-ink dark:text-slate-200">
                Texto institucional *
              </span>
              <textarea
                rows={3}
                required
                disabled={bloqueado}
                value={sobreTexto}
                onChange={(e) => setSobreTexto(e.target.value)}
                className="mt-1 w-full rounded-lg border border-steel bg-white px-3 py-2 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>
          </div>
        </section>

        {/* 4. Dados de Contato, Empresa e Google Maps */}
        <section className="space-y-4 rounded-xl border border-steel bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-steel pb-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-ink dark:text-slate-100">
              Dados da Empresa, Contato e Localização
            </h3>
            <p className="text-xs text-ink/65 dark:text-slate-400">
              Exibidos na seção de contato, links de WhatsApp, mapa interativo e rodapé.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <label className="block text-sm lg:col-span-2">
              <span className="font-medium text-ink dark:text-slate-200">Razão Social *</span>
              <input
                type="text"
                required
                disabled={bloqueado}
                value={razaoSocial}
                onChange={(e) => setRazaoSocial(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-ink dark:text-slate-200">CNPJ *</span>
              <input
                type="text"
                required
                disabled={bloqueado}
                value={cnpj}
                onChange={(e) => setCnpj(maskCpfCnpj(e.target.value))}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-ink dark:text-slate-200">CEP *</span>
              <input
                type="text"
                required
                disabled={bloqueado}
                value={cep}
                onChange={(e) => setCep(maskCep(e.target.value))}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-ink dark:text-slate-200">Telefone exibido *</span>
              <input
                type="text"
                required
                disabled={bloqueado}
                value={telefone}
                onChange={(e) => setTelefone(maskPhone(e.target.value))}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-ink dark:text-slate-200">
                Número do WhatsApp (com DDD) *
              </span>
              <input
                type="text"
                required
                disabled={bloqueado}
                value={whatsappNumero}
                onChange={(e) => setWhatsappNumero(e.target.value)}
                placeholder="3237462264"
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <label className="block text-sm lg:col-span-2">
              <span className="font-medium text-ink dark:text-slate-200">Endereço completo *</span>
              <input
                type="text"
                required
                disabled={bloqueado}
                value={endereco}
                onChange={(e) => setEndereco(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <label className="block text-sm md:col-span-2 lg:col-span-4">
              <span className="font-medium text-ink dark:text-slate-200">
                Horário de atendimento *
              </span>
              <input
                type="text"
                required
                disabled={bloqueado}
                value={horarioAtendimento}
                onChange={(e) => setHorarioAtendimento(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </label>

            <div className="space-y-1.5 md:col-span-2 lg:col-span-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-ink dark:text-slate-200">
                  Link ou código Embed do Google Maps
                </span>
                {!bloqueado && (
                  <button
                    type="button"
                    onClick={() => setMapsUrl(DEFAULT_GOOGLE_MAPS_EMBED)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-petrol hover:underline dark:text-sky-400"
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    Restaurar mapa padrão (Espera Feliz)
                  </button>
                )}
              </div>
              <input
                type="text"
                disabled={bloqueado}
                value={mapsUrl}
                onChange={(e) => setMapsUrl(e.target.value)}
                placeholder="Cole a URL https://www.google.com/maps/embed... ou o código <iframe>"
                className="h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
              />
            </div>
          </div>
        </section>

        {!bloqueado && (
          <div className="flex flex-wrap items-center justify-end gap-3">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-steel bg-white px-4 text-sm font-medium text-ink transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-sky-400"
            >
              <ExternalLink size={15} aria-hidden="true" />
              Visualizar Página
            </a>
            <button
              type="submit"
              disabled={salvando}
              className="h-10 rounded-lg bg-petrol px-5 text-sm font-medium text-white shadow-xs transition hover:bg-petrol-dark disabled:opacity-60"
            >
              {salvando ? 'Salvando Página Inicial…' : 'Salvar Página Inicial'}
            </button>
          </div>
        )}
      </form>
    </div>
  )
}
