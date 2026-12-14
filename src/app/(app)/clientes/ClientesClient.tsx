'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Plus, Search, Wrench, Archive, RotateCcw, Pencil, Trash2, X } from 'lucide-react'
import { ClienteQuickForm, type ClienteRecord } from '@/components/ClienteQuickForm'
import { MigrationNotice } from '@/components/MigrationNotice'
import { WhatsAppButton } from '@/components/WhatsAppButton'
import { OS_STATUS_LABEL, type AppRole, type OsStatus } from '@/lib/format'
import { supabaseBrowser } from '@/lib/supabase/client'

export type Cliente = ClienteRecord

export interface Equipamento {
  id: string
  cliente_id: string
  tipo: string
  marca: string | null
  modelo: string | null
  serie_placa: string | null
  observacoes: string | null
  created_at: string
}

export interface OrdemResumo {
  id: string
  cliente_id: string
  numero: number
  status: OsStatus
}

export function ClientesClient({
  initialClientes,
  initialEquipamentos,
  initialOrdens,
  role,
}: {
  initialClientes: Cliente[]
  initialEquipamentos: Equipamento[]
  initialOrdens: OrdemResumo[]
  role: AppRole
}) {
  const router = useRouter()
  const podeEditar = role === 'admin' || role === 'atendente' || role === 'caixa' || role === 'mecanico'

  const [clientes, setClientes] = useState<Cliente[]>(initialClientes)
  const [equipamentos, setEquipamentos] = useState<Equipamento[]>(initialEquipamentos)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<'ativos' | 'arquivados' | 'todos'>('ativos')
  const [selecionadoId, setSelecionadoId] = useState<string | null>(initialClientes[0]?.id ?? null)

  const [mostrarFormCliente, setMostrarFormCliente] = useState(false)
  const [editandoCliente, setEditandoCliente] = useState<Cliente | null>(null)
  const [missingColsNotice, setMissingColsNotice] = useState(false)

  const [mostrarFormEquip, setMostrarFormEquip] = useState(false)
  const [eqTipo, setEqTipo] = useState('')
  const [eqMarca, setEqMarca] = useState('')
  const [eqModelo, setEqModelo] = useState('')
  const [eqSerie, setEqSerie] = useState('')
  const [eqObs, setEqObs] = useState('')

  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const clientesFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return clientes.filter((c) => {
      if (filtro === 'ativos' && c.arquivado_em) return false
      if (filtro === 'arquivados' && !c.arquivado_em) return false
      if (!q) return true
      return [c.nome, c.documento, c.telefone, c.email, c.cidade].some((v) =>
        v?.toLowerCase().includes(q)
      )
    })
  }, [clientes, busca, filtro])

  const selecionado = clientes.find((c) => c.id === selecionadoId) ?? null
  const equipamentosDoSelecionado = equipamentos.filter((e) => e.cliente_id === selecionado?.id)
  const ordensDoSelecionado = initialOrdens.filter((o) => o.cliente_id === selecionado?.id)

  function abrirNovoCliente() {
    setEditandoCliente(null)
    setErro(null)
    setMostrarFormCliente(true)
  }

  function abrirEdicaoCliente(c: Cliente) {
    setEditandoCliente(c)
    setErro(null)
    setMostrarFormCliente(true)
  }

  function onClienteSalvo(salvo: Cliente, missingCols: boolean) {
    if (missingCols) setMissingColsNotice(true)
    if (editandoCliente) {
      setClientes((prev) => prev.map((c) => (c.id === salvo.id ? salvo : c)))
    } else {
      setClientes((prev) => [...prev, salvo].sort((a, b) => a.nome.localeCompare(b.nome)))
      setSelecionadoId(salvo.id)
    }
    setMostrarFormCliente(false)
    router.refresh()
  }

  async function alternarArquivoCliente(c: Cliente) {
    setSalvando(true)
    setErro(null)
    const novoValor = c.arquivado_em ? null : new Date().toISOString()
    const { data, error } = await supabaseBrowser()
      .from('clientes')
      .update({ arquivado_em: novoValor })
      .eq('id', c.id)
      .select('*')
      .single()
    setSalvando(false)
    if (error) {
      setErro(error.message)
      return
    }
    setClientes((prev) => prev.map((item) => (item.id === c.id ? data : item)))
    router.refresh()
  }

  async function adicionarEquipamento(e: React.FormEvent) {
    e.preventDefault()
    if (!selecionado || !eqTipo.trim()) return
    setSalvando(true)
    setErro(null)

    const { data, error } = await supabaseBrowser()
      .from('equipamentos')
      .insert({
        cliente_id: selecionado.id,
        tipo: eqTipo.trim(),
        marca: eqMarca.trim() || null,
        modelo: eqModelo.trim() || null,
        serie_placa: eqSerie.trim() || null,
        observacoes: eqObs.trim() || null,
      })
      .select('*')
      .single()

    setSalvando(false)
    if (error) {
      setErro(error.message)
      return
    }
    setEquipamentos((prev) => [data, ...prev])
    setEqTipo('')
    setEqMarca('')
    setEqModelo('')
    setEqSerie('')
    setEqObs('')
    setMostrarFormEquip(false)
    router.refresh()
  }

  async function removerEquipamento(id: string) {
    setSalvando(true)
    setErro(null)
    const { error } = await supabaseBrowser().from('equipamentos').delete().eq('id', id)
    setSalvando(false)
    if (error) {
      setErro('Não foi possível excluir: este equipamento já está vinculado a uma ordem de serviço.')
      return
    }
    setEquipamentos((prev) => prev.filter((item) => item.id !== id))
    router.refresh()
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-slate-100">
            Clientes e equipamentos
          </h1>
          <p className="mt-0.5 text-sm text-ink/70 dark:text-slate-400">
            Cadastro centralizado de clientes e máquinas atendidas.
          </p>
        </div>
        {podeEditar && (
          <button
            type="button"
            onClick={abrirNovoCliente}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-petrol px-4 text-sm font-medium text-white whitespace-nowrap transition hover:bg-petrol-dark"
          >
            <Plus size={16} aria-hidden="true" />
            Novo cliente
          </button>
        )}
      </header>

      {missingColsNotice && (
        <MigrationNotice tabela="clientes (cep, cidade, estado) — execute 0003_os_clientes_campos.sql" />
      )}

      {erro && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
        >
          {erro}
        </p>
      )}

      {mostrarFormCliente && podeEditar && (
        <section className="space-y-4 rounded-xl border border-steel bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-steel pb-3 dark:border-slate-800">
            <h2 className="text-base font-semibold">
              {editandoCliente ? 'Editar cliente' : 'Novo cliente'}
            </h2>
            <button
              type="button"
              onClick={() => setMostrarFormCliente(false)}
              className="rounded-md p-1.5 text-ink/60 hover:bg-paper hover:text-ink dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              aria-label="Fechar formulário"
            >
              <X size={18} />
            </button>
          </div>
          <ClienteQuickForm
            key={editandoCliente?.id ?? 'novo'}
            initial={editandoCliente}
            onSaved={onClienteSalvo}
            onCancel={() => setMostrarFormCliente(false)}
          />
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] max-w-md flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/50 dark:text-slate-400"
          />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome, CPF/CNPJ, telefone, cidade…"
            className="h-10 w-full rounded-lg border border-steel bg-white pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-steel bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              ['ativos', 'Ativos'],
              ['arquivados', 'Arquivados'],
              ['todos', 'Todos'],
            ] as const
          ).map(([valor, label]) => (
            <button
              key={valor}
              type="button"
              onClick={() => setFiltro(valor)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                filtro === valor
                  ? 'bg-petrol text-white'
                  : 'text-ink/70 hover:text-ink dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
        <section className="overflow-hidden rounded-xl border border-steel bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {clientesFiltrados.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-ink/70 dark:text-slate-400">Nenhum cliente encontrado.</p>
              {podeEditar && (
                <button
                  type="button"
                  onClick={abrirNovoCliente}
                  className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel px-3.5 text-sm font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
                >
                  Cadastrar primeiro cliente
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-steel/70 dark:divide-slate-800">
              {clientesFiltrados.map((c) => {
                const ativo = c.id === selecionado?.id
                const eqCount = equipamentos.filter((e) => e.cliente_id === c.id).length
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setSelecionadoId(c.id)}
                      className={`flex w-full items-center justify-between gap-4 px-5 py-3 text-left transition ${
                        ativo
                          ? 'bg-sky-50/80 dark:bg-sky-500/15'
                          : 'hover:bg-paper/60 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink dark:text-slate-100">
                          {c.nome}
                          {c.arquivado_em ? ' (Arquivado)' : ''}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-ink/65 dark:text-slate-400">
                          {[
                            c.telefone,
                            c.documento,
                            [c.cidade, c.estado].filter(Boolean).join('/'),
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Sem contato'}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs tabular-nums text-ink/60 dark:text-slate-400">
                        {eqCount} equip.
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-steel bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {!selecionado ? (
            <p className="py-10 text-center text-sm text-ink/65 dark:text-slate-400">
              Selecione um cliente na lista para ver detalhes e equipamentos.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-steel pb-4 dark:border-slate-800">
                <div className="min-w-0 space-y-1">
                  <h2 className="truncate text-lg font-semibold">{selecionado.nome}</h2>
                  <p className="text-xs text-ink/70 dark:text-slate-300">
                    {[selecionado.documento, selecionado.telefone, selecionado.email]
                      .filter(Boolean)
                      .join(' · ') || 'Sem documento ou contato cadastrado'}
                  </p>
                  {(selecionado.endereco || selecionado.cidade || selecionado.cep) && (
                    <p className="text-xs text-ink/70 dark:text-slate-400">
                      {[
                        selecionado.endereco,
                        [selecionado.cidade, selecionado.estado].filter(Boolean).join('/'),
                        selecionado.cep ? `CEP ${selecionado.cep}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                  {selecionado.observacoes && (
                    <p className="pt-1 text-sm text-ink/80 dark:text-slate-300">
                      {selecionado.observacoes}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <WhatsAppButton phone={selecionado.telefone} compact />
                  {podeEditar && (
                    <>
                      <button
                        type="button"
                        onClick={() => abrirEdicaoCliente(selecionado)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel px-3 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
                      >
                        <Pencil size={14} aria-hidden="true" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => alternarArquivoCliente(selecionado)}
                        disabled={salvando}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel px-3 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
                      >
                        {selecionado.arquivado_em ? (
                          <>
                            <RotateCcw size={14} aria-hidden="true" />
                            Restaurar
                          </>
                        ) : (
                          <>
                            <Archive size={14} aria-hidden="true" />
                            Arquivar
                          </>
                        )}
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">
                    Equipamentos ({equipamentosDoSelecionado.length})
                  </h3>
                  {podeEditar && (
                    <button
                      type="button"
                      onClick={() => setMostrarFormEquip((v) => !v)}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-steel px-2.5 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
                    >
                      <Plus size={14} aria-hidden="true" />
                      Adicionar equipamento
                    </button>
                  )}
                </div>

                {mostrarFormEquip && podeEditar && (
                  <form
                    onSubmit={adicionarEquipamento}
                    className="mt-3 space-y-3 border-t border-steel pt-3 dark:border-slate-800"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-xs">
                        <span className="font-medium">Tipo *</span>
                        <input
                          type="text"
                          required
                          placeholder="Motor elétrico, alternador, bomba…"
                          value={eqTipo}
                          onChange={(e) => setEqTipo(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                      </label>
                      <label className="block text-xs">
                        <span className="font-medium">Marca</span>
                        <input
                          type="text"
                          value={eqMarca}
                          onChange={(e) => setEqMarca(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                      </label>
                      <label className="block text-xs">
                        <span className="font-medium">Modelo</span>
                        <input
                          type="text"
                          value={eqModelo}
                          onChange={(e) => setEqModelo(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                      </label>
                      <label className="block text-xs">
                        <span className="font-medium">Nº série / Placa</span>
                        <input
                          type="text"
                          value={eqSerie}
                          onChange={(e) => setEqSerie(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                      </label>
                    </div>
                    <label className="block text-xs">
                      <span className="font-medium">Observações</span>
                      <input
                        type="text"
                        value={eqObs}
                        onChange={(e) => setEqObs(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setMostrarFormEquip(false)}
                        className="h-8 rounded-md border border-steel px-3 text-xs font-medium dark:border-slate-700 dark:text-slate-200"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={salvando}
                        className="h-8 rounded-md bg-petrol px-3 text-xs font-medium text-white hover:bg-petrol-dark"
                      >
                        Salvar equipamento
                      </button>
                    </div>
                  </form>
                )}

                {equipamentosDoSelecionado.length === 0 ? (
                  <p className="mt-3 text-xs text-ink/60 dark:text-slate-400">
                    Nenhum equipamento cadastrado para este cliente.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-steel/60 dark:divide-slate-800">
                    {equipamentosDoSelecionado.map((eq) => (
                      <li key={eq.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium">
                            {[eq.tipo, eq.marca, eq.modelo].filter(Boolean).join(' · ')}
                          </p>
                          {(eq.serie_placa || eq.observacoes) && (
                            <p className="text-xs text-ink/65 dark:text-slate-400">
                              {[eq.serie_placa ? `Série: ${eq.serie_placa}` : null, eq.observacoes]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                        </div>
                        {podeEditar && (
                          <button
                            type="button"
                            onClick={() => removerEquipamento(eq.id)}
                            className="rounded-md p-1.5 text-ink/50 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                            aria-label={`Excluir ${eq.tipo}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border-t border-steel pt-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">
                    Ordens de serviço ({ordensDoSelecionado.length})
                  </h3>
                  {podeEditar && (
                    <Link
                      href={`/os?nova=1&cliente=${selecionado.id}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-petrol px-3 text-xs font-medium text-white hover:bg-petrol-dark"
                    >
                      <Wrench size={13} aria-hidden="true" />
                      Nova OS para cliente
                    </Link>
                  )}
                </div>
                {ordensDoSelecionado.length === 0 ? (
                  <p className="mt-2 text-xs text-ink/60 dark:text-slate-400">
                    Nenhuma OS registrada ainda.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-steel/60 text-sm dark:divide-slate-800">
                    {ordensDoSelecionado.slice(0, 6).map((os) => (
                      <li key={os.id} className="flex items-center justify-between py-2">
                        <Link
                          href={`/os/${os.id}`}
                          className="font-mono font-medium text-petrol hover:underline dark:text-sky-400"
                        >
                          OS #{os.numero}
                        </Link>
                        <span className="text-xs text-ink/70 dark:text-slate-400">
                          {OS_STATUS_LABEL[os.status]}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
