'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import {
  Plus,
  Search,
  Boxes,
  ArrowLeft,
  UserPlus,
  Trash2,
  CheckCircle2,
} from 'lucide-react'
import { ClienteQuickForm, type ClienteRecord } from '@/components/ClienteQuickForm'
import { EstoqueModal, type EstoqueModalProduto } from '@/components/EstoqueModal'
import { MigrationNotice } from '@/components/MigrationNotice'
import { WhatsAppButton } from '@/components/WhatsAppButton'
import {
  formatCentsForInput,
  formatCurrency,
  formatDate,
  isMissingColumnError,
  OS_STATUS_COLOR,
  OS_STATUS_LABEL,
  OS_STATUS_OPTIONS,
  PAYMENT_METHODS,
  parseCurrencyToCents,
  type AppRole,
  type OsStatus,
} from '@/lib/format'
import { supabaseBrowser } from '@/lib/supabase/client'

interface OsListItem {
  id: string
  numero: number
  cliente_id: string
  equipamento_id: string | null
  status: OsStatus
  defeito_relatado: string | null
  prazo: string | null
  desconto_centavos: number
  forma_pagamento?: string | null
  created_at: string
  entregue_em: string | null
  clientes: { nome: string; telefone: string | null } | null
  equipamentos: { tipo: string; marca: string | null; modelo: string | null } | null
  os_itens: { qtd: number; preco_centavos: number }[]
}

interface EquipamentoOption {
  id: string
  cliente_id: string
  tipo: string
  marca: string | null
  modelo: string | null
  serie_placa: string | null
}

interface ItemRascunho {
  uid: string
  tipo: 'servico' | 'peca'
  produto_id: string | null
  descricao: string
  qtd: number
  preco_centavos: number
}

const CHECKLIST_CAMPOS = [
  ['carcaca_integra', 'Carcaça íntegra'],
  ['cabo_forca', 'Cabo / chicote'],
  ['parafusos_completos', 'Parafusos / tampas'],
  ['etiqueta_legivel', 'Etiqueta legível'],
] as const

export function OsListClient({
  initialOrdens,
  initialClientes,
  initialEquipamentos,
  initialProdutos,
  role,
  garantiaPadraoDias,
  initialStatusFiltro,
  initialAbrirNova,
  initialClienteId,
  destaqueId,
}: {
  initialOrdens: OsListItem[]
  initialClientes: ClienteRecord[]
  initialEquipamentos: EquipamentoOption[]
  initialProdutos: EstoqueModalProduto[]
  role: AppRole
  garantiaPadraoDias: number
  initialStatusFiltro: OsStatus | 'todas'
  initialAbrirNova: boolean
  initialClienteId: string
  destaqueId: string
}) {
  const router = useRouter()
  const isAdmin = role === 'admin'
  const podeCriar = role === 'admin' || role === 'atendente' || role === 'caixa' || role === 'mecanico'

  const [ordens, setOrdens] = useState<OsListItem[]>(initialOrdens)
  const [clientes, setClientes] = useState<ClienteRecord[]>(initialClientes)
  const [equipamentos, setEquipamentos] = useState<EquipamentoOption[]>(initialEquipamentos)
  const [statusFiltro, setStatusFiltro] = useState<OsStatus | 'todas'>(initialStatusFiltro)
  const [busca, setBusca] = useState('')
  const [mostrarNova, setMostrarNova] = useState(initialAbrirNova && podeCriar)
  const [ultimoCriadoId, setUltimoCriadoId] = useState(destaqueId)

  const [clienteId, setClienteId] = useState(initialClienteId || initialClientes[0]?.id || '')
  const [mostrarNovoCliente, setMostrarNovoCliente] = useState(false)
  const [missingColsNotice, setMissingColsNotice] = useState(false)

  const [equipamentoId, setEquipamentoId] = useState('')
  const [criarEquipInline, setCriarEquipInline] = useState(false)
  const [novoEquipTipo, setNovoEquipTipo] = useState('')
  const [novoEquipMarca, setNovoEquipMarca] = useState('')
  const [novoEquipModelo, setNovoEquipModelo] = useState('')
  const [novoEquipSerie, setNovoEquipSerie] = useState('')

  const [defeito, setDefeito] = useState('')
  const [prazo, setPrazo] = useState('')
  const [garantiaDias, setGarantiaDias] = useState(String(garantiaPadraoDias))
  const [formaPagamento, setFormaPagamento] = useState('pix')
  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    carcaca_integra: true,
    cabo_forca: true,
    parafusos_completos: true,
    etiqueta_legivel: true,
  })

  const [itensRascunho, setItensRascunho] = useState<ItemRascunho[]>([])
  const [servicoDesc, setServicoDesc] = useState('')
  const [servicoQtd, setServicoQtd] = useState('1')
  const [servicoPreco, setServicoPreco] = useState('0,00')
  const [estoqueModalOpen, setEstoqueModalOpen] = useState(false)

  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    setOrdens(initialOrdens)
  }, [initialOrdens])

  useEffect(() => {
    setStatusFiltro(initialStatusFiltro)
  }, [initialStatusFiltro])

  const clienteSelecionado = useMemo(
    () => clientes.find((c) => c.id === clienteId) ?? null,
    [clientes, clienteId]
  )

  const equipamentosDoCliente = useMemo(
    () => equipamentos.filter((e) => e.cliente_id === clienteId),
    [equipamentos, clienteId]
  )

  const ordensFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return ordens.filter((os) => {
      if (statusFiltro !== 'todas' && os.status !== statusFiltro) return false
      if (!q) return true
      const equipTexto = os.equipamentos
        ? [os.equipamentos.tipo, os.equipamentos.marca, os.equipamentos.modelo].filter(Boolean).join(' ')
        : ''
      return (
        String(os.numero).includes(q) ||
        os.clientes?.nome.toLowerCase().includes(q) ||
        equipTexto.toLowerCase().includes(q) ||
        os.defeito_relatado?.toLowerCase().includes(q)
      )
    })
  }, [ordens, statusFiltro, busca])

  function totalOs(os: OsListItem): number {
    const bruto = (os.os_itens ?? []).reduce(
      (acc, item) => acc + Math.round(Number(item.qtd) * item.preco_centavos),
      0
    )
    return Math.max(0, bruto - (os.desconto_centavos ?? 0))
  }

  function handleNovoClienteSalvo(novo: ClienteRecord, missingCols: boolean) {
    if (missingCols) setMissingColsNotice(true)
    setClientes((prev) => [...prev, novo].sort((a, b) => a.nome.localeCompare(b.nome)))
    setClienteId(novo.id)
    setEquipamentoId('')
    setMostrarNovoCliente(false)
  }

  function adicionarPecaDoEstoque(prod: EstoqueModalProduto) {
    setItensRascunho((prev) => [
      ...prev,
      {
        uid: `${prod.id}-${Date.now()}-${Math.random()}`,
        tipo: 'peca',
        produto_id: prod.id,
        descricao: prod.nome,
        qtd: 1,
        preco_centavos: prod.preco_centavos,
      },
    ])
    setEstoqueModalOpen(false)
  }

  function adicionarServicoRascunho() {
    const qtd = Number.parseFloat(servicoQtd.replace(',', '.'))
    if (!servicoDesc.trim() || !Number.isFinite(qtd) || qtd <= 0) return
    setItensRascunho((prev) => [
      ...prev,
      {
        uid: `srv-${Date.now()}-${Math.random()}`,
        tipo: 'servico',
        produto_id: null,
        descricao: servicoDesc.trim(),
        qtd,
        preco_centavos: parseCurrencyToCents(servicoPreco),
      },
    ])
    setServicoDesc('')
    setServicoQtd('1')
    setServicoPreco('0,00')
  }

  async function criarOs(e: React.FormEvent) {
    e.preventDefault()
    if (!clienteId) {
      setErro('Selecione ou cadastre um cliente antes de salvar a OS.')
      return
    }
    setSalvando(true)
    setErro(null)

    const supabase = supabaseBrowser()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    let eqIdFinal: string | null = equipamentoId || null
    let novoEquipCriado: EquipamentoOption | null = null

    if (criarEquipInline && novoEquipTipo.trim()) {
      const { data: eqData, error: eqErr } = await supabase
        .from('equipamentos')
        .insert({
          cliente_id: clienteId,
          tipo: novoEquipTipo.trim(),
          marca: novoEquipMarca.trim() || null,
          modelo: novoEquipModelo.trim() || null,
          serie_placa: novoEquipSerie.trim() || null,
        })
        .select('id, cliente_id, tipo, marca, modelo, serie_placa')
        .single()
      if (eqErr) {
        setSalvando(false)
        setErro(eqErr.message)
        return
      }
      novoEquipCriado = eqData
      setEquipamentos((prev) => [eqData, ...prev])
      eqIdFinal = eqData.id
    }

    const basePayload = {
      cliente_id: clienteId,
      equipamento_id: eqIdFinal,
      status: 'em_andamento' as OsStatus,
      defeito_relatado: defeito.trim() || null,
      prazo: prazo || null,
      garantia_dias: Math.max(0, Number.parseInt(garantiaDias || '0', 10) || 0),
      checklist_entrada: checklist,
      forma_pagamento: formaPagamento || null,
      criado_por: user?.id ?? null,
    }

    let { data: osCriada, error: osErr } = await supabase
      .from('ordens_servico')
      .insert(basePayload)
      .select(
        'id, numero, cliente_id, equipamento_id, status, defeito_relatado, prazo, desconto_centavos, created_at, entregue_em'
      )
      .single()

    if (osErr && isMissingColumnError(osErr)) {
      setMissingColsNotice(true)
      const { forma_pagamento: _fp, ...semForma } = basePayload
      const retry = await supabase
        .from('ordens_servico')
        .insert({
          ...semForma,
          checklist_entrada: { ...checklist, forma_pagamento: formaPagamento },
        })
        .select(
          'id, numero, cliente_id, equipamento_id, status, defeito_relatado, prazo, desconto_centavos, created_at, entregue_em'
        )
        .single()
      osCriada = retry.data
      osErr = retry.error
    }

    if (osErr || !osCriada) {
      setSalvando(false)
      setErro(osErr?.message ?? 'Erro ao salvar a ordem de serviço.')
      return
    }

    if (itensRascunho.length > 0) {
      const { error: itensErr } = await supabase.from('os_itens').insert(
        itensRascunho.map((item) => ({
          os_id: osCriada.id,
          tipo: item.tipo,
          produto_id: item.produto_id,
          descricao: item.descricao,
          qtd: item.qtd,
          preco_centavos: item.preco_centavos,
        }))
      )
      if (itensErr) {
        setSalvando(false)
        setErro(`OS #${osCriada.numero} criada, mas houve erro ao lançar itens: ${itensErr.message}`)
        return
      }
    }

    const clienteInfo = clientes.find((c) => c.id === clienteId)
    const eqInfo = novoEquipCriado ?? equipamentos.find((eq) => eq.id === eqIdFinal) ?? null

    const novaLinha: OsListItem = {
      ...(osCriada as unknown as OsListItem),
      clientes: clienteInfo ? { nome: clienteInfo.nome, telefone: clienteInfo.telefone } : null,
      equipamentos: eqInfo
        ? { tipo: eqInfo.tipo, marca: eqInfo.marca, modelo: eqInfo.modelo }
        : null,
      os_itens: itensRascunho.map((i) => ({ qtd: i.qtd, preco_centavos: i.preco_centavos })),
    }

    setOrdens((prev) => [novaLinha, ...prev])
    setSalvando(false)

    setDefeito('')
    setPrazo('')
    setEquipamentoId('')
    setCriarEquipInline(false)
    setNovoEquipTipo('')
    setNovoEquipMarca('')
    setNovoEquipModelo('')
    setNovoEquipSerie('')
    setItensRascunho([])

    setMostrarNova(false)
    setStatusFiltro('em_andamento')
    setUltimoCriadoId(osCriada.id)
    router.replace(`/os?status=em_andamento&destaque=${osCriada.id}`)
    router.refresh()
  }

  if (mostrarNova && podeCriar) {
    return (
      <div className="mx-auto max-w-[1360px] space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-steel pb-3 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMostrarNova(false)
                router.replace('/os')
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel bg-white px-3 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Voltar à lista
            </button>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-ink dark:text-slate-100">
                Nova Ordem de Serviço
              </h1>
              <p className="text-xs text-ink/65 dark:text-slate-400">
                Preenchimento em página única · ao salvar, será encaminhada para Serviços em andamento.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEstoqueModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel bg-white px-3.5 text-xs font-medium whitespace-nowrap hover:border-petrol dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
          >
            <Boxes size={15} aria-hidden="true" />
            Consultar estoque
          </button>
        </header>

        {missingColsNotice && (
          <MigrationNotice tabela="clientes / ordens_servico — execute 0003_os_clientes_campos.sql" />
        )}

        {erro && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
          >
            {erro}
          </p>
        )}

        {mostrarNovoCliente && (
          <section className="space-y-3 rounded-xl border border-petrol/40 bg-white p-4 shadow-sm dark:border-sky-500/40 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-steel pb-2 dark:border-slate-800">
              <h2 className="text-sm font-semibold">Cadastro rápido de cliente</h2>
              <button
                type="button"
                onClick={() => setMostrarNovoCliente(false)}
                className="text-xs text-ink/65 hover:text-ink dark:text-slate-400 dark:hover:text-slate-100"
              >
                Fechar
              </button>
            </div>
            <ClienteQuickForm
              compact
              submitLabel="Salvar cliente e vincular à OS"
              onSaved={handleNovoClienteSalvo}
              onCancel={() => setMostrarNovoCliente(false)}
            />
          </section>
        )}

        <form onSubmit={criarOs} className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <section className="space-y-3 rounded-xl border border-steel bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-ink dark:text-slate-200">Cliente *</span>
                    <button
                      type="button"
                      onClick={() => setMostrarNovoCliente((v) => !v)}
                      className="inline-flex items-center gap-1 font-medium text-petrol hover:underline dark:text-sky-400"
                    >
                      <UserPlus size={12} aria-hidden="true" />
                      {mostrarNovoCliente ? 'Ocultar cadastro' : 'Novo cliente'}
                    </button>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <select
                      required
                      value={clienteId}
                      onChange={(e) => {
                        setClienteId(e.target.value)
                        setEquipamentoId('')
                      }}
                      className="h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="">Selecione um cliente…</option>
                      {clientes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                          {c.documento ? ` (${c.documento})` : ''}
                        </option>
                      ))}
                    </select>
                    <WhatsAppButton phone={clienteSelecionado?.telefone} compact />
                  </div>
                </div>

                <div className="text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-ink dark:text-slate-200">Equipamento</span>
                    <button
                      type="button"
                      onClick={() => setCriarEquipInline((v) => !v)}
                      className="font-medium text-petrol hover:underline dark:text-sky-400"
                    >
                      {criarEquipInline ? 'Selecionar existente' : '+ Novo equipamento'}
                    </button>
                  </div>
                  {!criarEquipInline ? (
                    <select
                      value={equipamentoId}
                      onChange={(e) => setEquipamentoId(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="">Sem equipamento específico</option>
                      {equipamentosDoCliente.map((eq) => (
                        <option key={eq.id} value={eq.id}>
                          {[eq.tipo, eq.marca, eq.modelo].filter(Boolean).join(' · ')}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="mt-1 grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        required
                        placeholder="Tipo (Motor, Bomba…) *"
                        value={novoEquipTipo}
                        onChange={(e) => setNovoEquipTipo(e.target.value)}
                        className="h-9 rounded-lg border border-steel bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        placeholder="Marca / Modelo"
                        value={novoEquipMarca}
                        onChange={(e) => setNovoEquipMarca(e.target.value)}
                        className="h-9 rounded-lg border border-steel bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        placeholder="Modelo"
                        value={novoEquipModelo}
                        onChange={(e) => setNovoEquipModelo(e.target.value)}
                        className="h-9 rounded-lg border border-steel bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        placeholder="Nº Série / Placa"
                        value={novoEquipSerie}
                        onChange={(e) => setNovoEquipSerie(e.target.value)}
                        className="h-9 rounded-lg border border-steel bg-white px-2.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </div>
                  )}
                </div>
              </div>

              <label className="block text-xs">
                <span className="font-medium text-ink dark:text-slate-200">
                  Defeito relatado / Serviço solicitado
                </span>
                <textarea
                  rows={2}
                  value={defeito}
                  onChange={(e) => setDefeito(e.target.value)}
                  placeholder="Descreva o problema relatado e observações de bancada…"
                  className="mt-1 w-full rounded-lg border border-steel bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </label>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-steel/60 pt-2.5 dark:border-slate-800">
                <span className="text-xs font-medium text-ink/70 dark:text-slate-400">
                  Checklist:
                </span>
                {CHECKLIST_CAMPOS.map(([chave, rotulo]) => (
                  <label key={chave} className="inline-flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={Boolean(checklist[chave])}
                      onChange={(e) =>
                        setChecklist((prev) => ({ ...prev, [chave]: e.target.checked }))
                      }
                      className="h-3.5 w-3.5 accent-petrol"
                    />
                    <span>{rotulo}</span>
                  </label>
                ))}
              </div>
            </section>

            <section className="space-y-3 rounded-xl border border-steel bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Peças e serviços iniciais</h2>
                <button
                  type="button"
                  onClick={() => setEstoqueModalOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-steel px-2.5 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
                >
                  <Boxes size={13} aria-hidden="true" />
                  Buscar peça no estoque
                </button>
              </div>

              <div className="grid items-end gap-2 sm:grid-cols-[1fr_70px_100px_auto]">
                <label className="block text-xs">
                  <span className="font-medium">Serviço rápido</span>
                  <input
                    type="text"
                    value={servicoDesc}
                    onChange={(e) => setServicoDesc(e.target.value)}
                    placeholder="Ex: Mão de obra, rebobinamento…"
                    className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium">Qtd</span>
                  <input
                    type="text"
                    value={servicoQtd}
                    onChange={(e) => setServicoQtd(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium">Valor (R$)</span>
                  <input
                    type="text"
                    value={servicoPreco}
                    onChange={(e) => setServicoPreco(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </label>
                <button
                  type="button"
                  onClick={adicionarServicoRascunho}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-steel bg-paper px-3 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-sky-400"
                >
                  <Plus size={14} aria-hidden="true" />
                  Incluir
                </button>
              </div>

              {itensRascunho.length > 0 && (
                <div className="max-h-36 overflow-x-auto overflow-y-auto border-t border-steel/60 pt-2 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                      {itensRascunho.map((item) => (
                        <tr key={item.uid}>
                          <td className="py-1.5 pr-2 text-ink/60 dark:text-slate-400">
                            {item.tipo === 'peca' ? 'Peça' : 'Serviço'}
                          </td>
                          <td className="py-1.5 pr-2 font-medium">{item.descricao}</td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                            {item.qtd}x
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                            {formatCurrency(item.preco_centavos)}
                          </td>
                          <td className="py-1.5 pl-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setItensRascunho((prev) => prev.filter((i) => i.uid !== item.uid))
                              }
                              className="rounded p-1 text-ink/50 hover:text-red-700 dark:text-slate-400 dark:hover:text-red-400"
                              aria-label={`Remover ${item.descricao}`}
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <section className="space-y-3 rounded-xl border border-steel bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-semibold">Prazo, garantia e pagamento</h2>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="font-medium">Prazo previsto</span>
                  <input
                    type="date"
                    value={prazo}
                    onChange={(e) => setPrazo(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </label>

                <label className="block text-xs">
                  <span className="font-medium">Garantia (dias)</span>
                  <input
                    type="number"
                    min={0}
                    value={garantiaDias}
                    onChange={(e) => setGarantiaDias(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </label>

                <label className="block text-xs sm:col-span-2">
                  <span className="font-medium">Forma de pagamento</span>
                  <select
                    value={formaPagamento}
                    onChange={(e) => setFormaPagamento(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {clienteSelecionado && (
                <div className="space-y-0.5 rounded-lg border border-steel/80 bg-paper/60 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/70">
                  <p className="font-semibold text-ink dark:text-slate-100">
                    {clienteSelecionado.nome}
                  </p>
                  <p className="text-ink/70 dark:text-slate-300">
                    {[clienteSelecionado.documento, clienteSelecionado.telefone]
                      .filter(Boolean)
                      .join(' · ') || 'Sem documento/telefone'}
                  </p>
                  {(clienteSelecionado.endereco || clienteSelecionado.cidade) && (
                    <p className="text-ink/65 dark:text-slate-400">
                      {[
                        clienteSelecionado.endereco,
                        [clienteSelecionado.cidade, clienteSelecionado.estado]
                          .filter(Boolean)
                          .join('/'),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2 border-t border-steel pt-3 dark:border-slate-800">
                {isAdmin && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-ink/70 dark:text-slate-400">
                      Total estimado dos itens
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(
                        itensRascunho.reduce(
                          (acc, i) => acc + Math.round(i.qtd * i.preco_centavos),
                          0
                        )
                      )}
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={salvando || !clienteId}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-petrol px-4 text-sm font-medium text-white transition hover:bg-petrol-dark disabled:opacity-50"
                >
                  <CheckCircle2 size={16} aria-hidden="true" />
                  {salvando ? 'Salvando OS…' : 'Concluir e enviar para Serviços em andamento'}
                </button>
              </div>
            </section>
          </div>
        </form>

        <EstoqueModal
          open={estoqueModalOpen}
          onClose={() => setEstoqueModalOpen(false)}
          initialProdutos={initialProdutos}
          onSelectProduto={adicionarPecaDoEstoque}
        />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-slate-100">
            Ordens de serviço
          </h1>
          <p className="mt-0.5 text-sm text-ink/70 dark:text-slate-400">
            Acompanhamento de bancada, peças, serviços e entregas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEstoqueModalOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-steel bg-white px-4 text-sm font-medium whitespace-nowrap hover:border-petrol dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
          >
            <Boxes size={16} aria-hidden="true" />
            Consultar estoque
          </button>
          {podeCriar && (
            <button
              type="button"
              onClick={() => {
                setUltimoCriadoId('')
                setMostrarNova(true)
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-petrol px-4 text-sm font-medium text-white whitespace-nowrap transition hover:bg-petrol-dark"
            >
              <Plus size={16} aria-hidden="true" />
              Nova OS
            </button>
          )}
        </div>
      </header>

      {ultimoCriadoId && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200">
          <span>
            Ordem de serviço salva e encaminhada para <strong>Serviços em andamento</strong>.
          </span>
          <Link href={`/os/${ultimoCriadoId}`} className="font-medium underline">
            Abrir OS
          </Link>
        </div>
      )}

      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/50 dark:text-slate-400"
          />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por número da OS, cliente, equipamento ou defeito…"
            className="h-10 w-full rounded-lg border border-steel bg-white pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-steel bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setStatusFiltro('todas')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
              statusFiltro === 'todas'
                ? 'bg-petrol text-white'
                : 'text-ink/70 hover:text-ink dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Todas ({ordens.length})
          </button>
          {OS_STATUS_OPTIONS.map((opt) => {
            const count = ordens.filter((o) => o.status === opt.value).length
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFiltro(opt.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                  statusFiltro === opt.value
                    ? 'bg-petrol text-white'
                    : 'text-ink/70 hover:text-ink dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {opt.label} ({count})
              </button>
            )
          })}
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border border-steel bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {ordensFiltradas.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-ink/70 dark:text-slate-400">
              Nenhuma ordem de serviço encontrada para este filtro.
            </p>
            {podeCriar && (
              <button
                type="button"
                onClick={() => setMostrarNova(true)}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel px-3.5 text-sm font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
              >
                Abrir nova OS
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-steel text-xs text-ink/60 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">OS</th>
                  <th className="px-4 py-3 font-medium">Cliente</th>
                  <th className="px-4 py-3 font-medium">Equipamento</th>
                  <th className="px-4 py-3 font-medium">Prazo</th>
                  <th className="px-4 py-3 font-medium">Etapa</th>
                  {isAdmin && <th className="px-5 py-3 text-right font-medium">Valor</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                {ordensFiltradas.map((os) => (
                  <tr
                    key={os.id}
                    className={`transition hover:bg-paper/60 dark:hover:bg-slate-800/50 ${
                      os.id === ultimoCriadoId ? 'bg-emerald-50/50 dark:bg-emerald-500/10' : ''
                    }`}
                  >
                    <td className="px-5 py-3 font-mono tabular-nums">
                      <Link
                        href={`/os/${os.id}`}
                        className="font-semibold text-petrol hover:underline dark:text-sky-400"
                      >
                        #{os.numero}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <Link href={`/os/${os.id}`} className="hover:underline">
                        {os.clientes?.nome ?? '—'}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-ink/75 dark:text-slate-300">
                      {os.equipamentos
                        ? [os.equipamentos.tipo, os.equipamentos.marca, os.equipamentos.modelo]
                            .filter(Boolean)
                            .join(' ')
                        : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-ink/75 dark:text-slate-300">
                      {formatDate(os.prazo)}
                    </td>
                    <td className={`px-4 py-3 font-medium ${OS_STATUS_COLOR[os.status]}`}>
                      {OS_STATUS_LABEL[os.status]}
                    </td>
                    {isAdmin && (
                      <td className="px-5 py-3 text-right font-mono font-medium tabular-nums">
                        {formatCurrency(totalOs(os))}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <EstoqueModal
        open={estoqueModalOpen}
        onClose={() => setEstoqueModalOpen(false)}
        initialProdutos={initialProdutos}
      />
    </div>
  )
}
