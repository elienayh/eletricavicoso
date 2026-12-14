'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Boxes,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import { EstoqueModal, type EstoqueModalProduto } from '@/components/EstoqueModal'
import { MigrationNotice } from '@/components/MigrationNotice'
import { OsPrintSheet } from '@/components/OsPrintSheet'
import { WhatsAppButton } from '@/components/WhatsAppButton'
import type { WorkshopConfig } from '@/lib/config'
import {
  formatCentsForInput,
  formatCurrency,
  formatDate,
  formatDateTime,
  isMissingColumnError,
  OS_STATUS_COLOR,
  OS_STATUS_LABEL,
  OS_STATUS_OPTIONS,
  PAYMENT_METHOD_LABEL,
  PAYMENT_METHODS,
  parseCurrencyToCents,
  type AppRole,
  type OsStatus,
} from '@/lib/format'
import { supabaseBrowser } from '@/lib/supabase/client'

interface ClienteOption {
  id: string
  nome: string
  documento: string | null
  telefone: string | null
  email: string | null
  cep?: string | null
  endereco: string | null
  cidade?: string | null
  estado?: string | null
}

interface EquipamentoOption {
  id: string
  cliente_id: string
  tipo: string
  marca: string | null
  modelo: string | null
  serie_placa: string | null
}

interface OsDetail {
  id: string
  numero: number
  cliente_id: string
  equipamento_id: string | null
  status: OsStatus
  defeito_relatado: string | null
  checklist_entrada: Record<string, unknown> | null
  prazo: string | null
  garantia_dias: number
  desconto_centavos: number
  forma_pagamento?: string | null
  created_at: string
  entregue_em: string | null
  clientes: ClienteOption | null
  equipamentos: {
    id: string
    tipo: string
    marca: string | null
    modelo: string | null
    serie_placa: string | null
  } | null
}

interface OsItem {
  id: string
  os_id: string
  tipo: 'servico' | 'peca'
  produto_id: string | null
  descricao: string
  qtd: number
  preco_centavos: number
  produtos?: { nome: string; sku: string | null; unidade: string } | null
}

interface HistoricoItem {
  id: number
  de: OsStatus | null
  para: OsStatus
  em: string
  profiles?: { nome: string | null; email: string | null } | null
}

interface PagamentoItem {
  id: string
  tipo: string
  forma_pagamento: string
  valor_centavos: number
  criado_em: string
  descricao: string
}

const CHECKLIST_FIELDS = [
  ['carcaca_integra', 'Carcaça íntegra'],
  ['cabo_forca', 'Cabo / chicote'],
  ['parafusos_completos', 'Parafusos / tampas'],
  ['etiqueta_legivel', 'Etiqueta legível'],
] as const

export function OsDetailClient({
  initialOs,
  initialItens,
  initialHistorico,
  produtos,
  clientes = [],
  equipamentos = [],
  initialPagamentos,
  caixaDisponivel,
  role,
  config,
}: {
  initialOs: OsDetail
  initialItens: OsItem[]
  initialHistorico: HistoricoItem[]
  produtos: EstoqueModalProduto[]
  clientes?: ClienteOption[]
  equipamentos?: EquipamentoOption[]
  initialPagamentos: PagamentoItem[]
  caixaDisponivel: boolean
  role: AppRole
  config: WorkshopConfig
}) {
  const router = useRouter()
  const podeEditar =
    role === 'admin' || role === 'atendente' || role === 'caixa' || role === 'mecanico'
  const podeFinanceiro = role !== 'mecanico'
  const podeMudarStatus = podeEditar
  const podeEntregar = podeEditar

  const formaInicial =
    initialOs.forma_pagamento ||
    (typeof initialOs.checklist_entrada?.forma_pagamento === 'string'
      ? initialOs.checklist_entrada.forma_pagamento
      : 'pix')

  const [os, setOs] = useState<OsDetail>(initialOs)
  const [itens, setItens] = useState<OsItem[]>(initialItens)
  const [pagamentos, setPagamentos] = useState<PagamentoItem[]>(initialPagamentos)
  const [produtosList, setProdutosList] = useState<EstoqueModalProduto[]>(produtos)
  const [equipamentosList, setEquipamentosList] = useState<EquipamentoOption[]>(equipamentos)

  const [status, setStatus] = useState<OsStatus>(initialOs.status)
  const [defeito, setDefeito] = useState(initialOs.defeito_relatado ?? '')
  const [prazo, setPrazo] = useState(initialOs.prazo ?? '')
  const [garantiaDias, setGarantiaDias] = useState(String(initialOs.garantia_dias ?? 0))
  const [formaPagamento, setFormaPagamento] = useState(formaInicial)
  const [descontoInput, setDescontoInput] = useState(
    formatCentsForInput(initialOs.desconto_centavos ?? 0)
  )
  const [checklist, setChecklist] = useState<Record<string, boolean>>(() => {
    const raw = initialOs.checklist_entrada ?? {}
    return {
      carcaca_integra: Boolean(raw.carcaca_integra),
      cabo_forca: Boolean(raw.cabo_forca),
      parafusos_completos: Boolean(raw.parafusos_completos),
      etiqueta_legivel: Boolean(raw.etiqueta_legivel),
    }
  })

  // Edição inline de cliente / equipamento
  const [editandoClienteEquip, setEditandoClienteEquip] = useState(false)
  const [editClienteId, setEditClienteId] = useState(initialOs.cliente_id)
  const [editEquipId, setEditEquipId] = useState(initialOs.equipamento_id ?? '')
  const [equipTipo, setEquipTipo] = useState(initialOs.equipamentos?.tipo ?? '')
  const [equipMarca, setEquipMarca] = useState(initialOs.equipamentos?.marca ?? '')
  const [equipModelo, setEquipModelo] = useState(initialOs.equipamentos?.modelo ?? '')
  const [equipSerie, setEquipSerie] = useState(initialOs.equipamentos?.serie_placa ?? '')

  // Novo item
  const [itemTipo, setItemTipo] = useState<'servico' | 'peca'>('servico')
  const [itemProdutoId, setItemProdutoId] = useState('')
  const [itemDesc, setItemDesc] = useState('')
  const [itemQtd, setItemQtd] = useState('1')
  const [itemPreco, setItemPreco] = useState('0,00')

  // Edição inline de item existente
  const [editItemId, setEditItemId] = useState<string | null>(null)
  const [editItemDesc, setEditItemDesc] = useState('')
  const [editItemQtd, setEditItemQtd] = useState('1')
  const [editItemPreco, setEditItemPreco] = useState('0,00')

  const [estoqueModalOpen, setEstoqueModalOpen] = useState(false)
  const [missingColsNotice, setMissingColsNotice] = useState(false)

  const [mostrarPagto, setMostrarPagto] = useState(false)
  const [pagtoForma, setPagtoForma] = useState(formaInicial)
  const [pagtoValor, setPagtoValor] = useState('0,00')

  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [printedAtLabel, setPrintedAtLabel] = useState('')

  useEffect(() => {
    setPrintedAtLabel(formatDateTime(new Date().toISOString()))
  }, [])

  const finalizada = os.status === 'entregue' || os.status === 'cancelada'
  const subtotalCentavos = itens.reduce(
    (acc, item) => acc + Math.round(Number(item.qtd) * item.preco_centavos),
    0
  )
  const descontoCentavos = parseCurrencyToCents(descontoInput)
  const totalCentavos = Math.max(0, subtotalCentavos - descontoCentavos)
  const totalPagoCentavos = pagamentos
    .filter((p) => p.tipo === 'entrada')
    .reduce((acc, p) => acc + p.valor_centavos, 0)
  const saldoAPagar = Math.max(0, totalCentavos - totalPagoCentavos)
  const descontoPendenteSalvar = descontoCentavos !== (os.desconto_centavos ?? 0)

  const equipamentosDoClienteEdit = useMemo(
    () => equipamentosList.filter((e) => e.cliente_id === editClienteId),
    [equipamentosList, editClienteId]
  )

  const checklistParaImpressao = useMemo<Record<string, unknown>>(
    () => ({
      ...(os.checklist_entrada ?? {}),
      ...checklist,
    }),
    [os.checklist_entrada, checklist]
  )

  function abrirEdicaoClienteEquip() {
    setEditClienteId(os.cliente_id)
    setEditEquipId(os.equipamento_id ?? '')
    setEquipTipo(os.equipamentos?.tipo ?? '')
    setEquipMarca(os.equipamentos?.marca ?? '')
    setEquipModelo(os.equipamentos?.modelo ?? '')
    setEquipSerie(os.equipamentos?.serie_placa ?? '')
    setErro(null)
    setEditandoClienteEquip(true)
  }

  function aoTrocarClienteEdit(novoClienteId: string) {
    setEditClienteId(novoClienteId)
    const lista = equipamentosList.filter((e) => e.cliente_id === novoClienteId)
    const primeiro = lista[0]
    if (primeiro) {
      setEditEquipId(primeiro.id)
      setEquipTipo(primeiro.tipo)
      setEquipMarca(primeiro.marca ?? '')
      setEquipModelo(primeiro.modelo ?? '')
      setEquipSerie(primeiro.serie_placa ?? '')
    } else {
      setEditEquipId('__novo__')
      setEquipTipo('')
      setEquipMarca('')
      setEquipModelo('')
      setEquipSerie('')
    }
  }

  function aoTrocarEquipEdit(novoEquipId: string) {
    setEditEquipId(novoEquipId)
    if (novoEquipId === '__novo__' || !novoEquipId) {
      setEquipTipo('')
      setEquipMarca('')
      setEquipModelo('')
      setEquipSerie('')
      return
    }
    const eq = equipamentosList.find((e) => e.id === novoEquipId)
    if (eq) {
      setEquipTipo(eq.tipo)
      setEquipMarca(eq.marca ?? '')
      setEquipModelo(eq.modelo ?? '')
      setEquipSerie(eq.serie_placa ?? '')
    }
  }

  async function salvarClienteEquipamento(e: React.FormEvent) {
    e.preventDefault()
    if (!editClienteId) {
      setErro('Selecione um cliente.')
      return
    }

    setSalvando(true)
    setErro(null)
    setSucesso(null)

    const supabase = supabaseBrowser()
    let finalEquipId: string | null = editEquipId && editEquipId !== '__novo__' ? editEquipId : null
    let finalEquipObj: OsDetail['equipamentos'] = os.equipamentos

    if (editEquipId === '__novo__') {
      if (!equipTipo.trim()) {
        setSalvando(false)
        setErro('Informe o tipo do equipamento (ex: Motor trifásico 5 CV).')
        return
      }
      const { data: novoEq, error: eqErr } = await supabase
        .from('equipamentos')
        .insert({
          cliente_id: editClienteId,
          tipo: equipTipo.trim(),
          marca: equipMarca.trim() || null,
          modelo: equipModelo.trim() || null,
          serie_placa: equipSerie.trim() || null,
        })
        .select('id, cliente_id, tipo, marca, modelo, serie_placa')
        .single()

      if (eqErr || !novoEq) {
        setSalvando(false)
        setErro(eqErr?.message ?? 'Erro ao cadastrar equipamento.')
        return
      }
      finalEquipId = novoEq.id
      finalEquipObj = novoEq
      setEquipamentosList((prev) => [...prev, novoEq])
    } else if (finalEquipId) {
      if (!equipTipo.trim()) {
        setSalvando(false)
        setErro('Informe o tipo do equipamento.')
        return
      }
      const { data: updEq, error: eqErr } = await supabase
        .from('equipamentos')
        .update({
          tipo: equipTipo.trim(),
          marca: equipMarca.trim() || null,
          modelo: equipModelo.trim() || null,
          serie_placa: equipSerie.trim() || null,
        })
        .eq('id', finalEquipId)
        .select('id, cliente_id, tipo, marca, modelo, serie_placa')
        .single()

      if (eqErr || !updEq) {
        setSalvando(false)
        setErro(eqErr?.message ?? 'Erro ao atualizar equipamento.')
        return
      }
      finalEquipObj = updEq
      setEquipamentosList((prev) => prev.map((eq) => (eq.id === updEq.id ? updEq : eq)))
    } else {
      finalEquipObj = null
    }

    const { error: osErr } = await supabase
      .from('ordens_servico')
      .update({
        cliente_id: editClienteId,
        equipamento_id: finalEquipId,
      })
      .eq('id', os.id)

    setSalvando(false)
    if (osErr) {
      setErro(osErr.message)
      return
    }

    const novoCliente =
      clientes.find((c) => c.id === editClienteId) ?? os.clientes
    setOs((prev) => ({
      ...prev,
      cliente_id: editClienteId,
      equipamento_id: finalEquipId,
      clientes: novoCliente,
      equipamentos: finalEquipObj,
    }))
    setEditandoClienteEquip(false)
    setSucesso('Cliente e equipamento atualizados na OS.')
    router.refresh()
  }

  async function salvarDadosOs(e: React.FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setErro(null)
    setSucesso(null)

    const supabase = supabaseBrowser()
    const checklistPayload = {
      ...(os.checklist_entrada ?? {}),
      ...checklist,
    }

    const payload = podeEditar
      ? {
          status,
          defeito_relatado: defeito.trim() || null,
          checklist_entrada: checklistPayload,
          prazo: prazo || null,
          garantia_dias: Math.max(0, Number.parseInt(garantiaDias || '0', 10) || 0),
          ...(podeFinanceiro ? { desconto_centavos: descontoCentavos } : {}),
          forma_pagamento: formaPagamento || null,
        }
      : { status }

    let { data, error } = await supabase
      .from('ordens_servico')
      .update(payload)
      .eq('id', os.id)
      .select('*')
      .single()

    if (error && isMissingColumnError(error) && podeEditar) {
      setMissingColsNotice(true)
      const { forma_pagamento: _fp, ...semForma } = payload as typeof payload & {
        forma_pagamento?: string | null
      }
      const retry = await supabase
        .from('ordens_servico')
        .update({
          ...semForma,
          checklist_entrada: { ...checklistPayload, forma_pagamento: formaPagamento },
        })
        .eq('id', os.id)
        .select('*')
        .single()
      data = retry.data
      error = retry.error
    }

    setSalvando(false)
    if (error || !data) {
      setErro(error?.message ?? 'Erro ao salvar alterações.')
      return
    }
    setOs((prev) => ({ ...prev, ...data }))
    setSucesso('Ordem de serviço atualizada.')
    router.refresh()
  }

  async function salvarDescontoRapido() {
    if (!podeFinanceiro || finalizada) return
    setSalvando(true)
    setErro(null)
    setSucesso(null)

    const { data, error } = await supabaseBrowser()
      .from('ordens_servico')
      .update({ desconto_centavos: descontoCentavos })
      .eq('id', os.id)
      .select('*')
      .single()

    setSalvando(false)
    if (error || !data) {
      setErro(error?.message ?? 'Erro ao salvar desconto.')
      return
    }
    setOs((prev) => ({ ...prev, ...data }))
    setSucesso('Desconto aplicado na OS.')
    router.refresh()
  }

  async function reabrirOs() {
    if (!podeEditar || !finalizada) return
    setSalvando(true)
    setErro(null)
    setSucesso(null)

    const supabase = supabaseBrowser()
    let estornouEstoque = false

    if (os.status === 'entregue') {
      const { data: movsOs, error: movReadErr } = await supabase
        .from('estoque_movimentos')
        .select('produto_id, tipo, qtd')
        .eq('origem', 'os')
        .eq('ref_id', os.id)

      if (movReadErr) {
        setSalvando(false)
        setErro(`Não foi possível consultar baixas de estoque da OS: ${movReadErr.message}`)
        return
      }

      const saldoLiquidoBaixado = new Map<string, number>()
      for (const m of movsOs ?? []) {
        const atual = saldoLiquidoBaixado.get(m.produto_id) ?? 0
        const qtdNum = Number(m.qtd) || 0
        if (m.tipo === 'saida') {
          saldoLiquidoBaixado.set(m.produto_id, atual + qtdNum)
        } else {
          saldoLiquidoBaixado.set(m.produto_id, atual - qtdNum)
        }
      }

      const estornos = Array.from(saldoLiquidoBaixado.entries())
        .filter(([, qtdLiquida]) => qtdLiquida > 0.0001)
        .map(([produto_id, qtdLiquida]) => ({
          produto_id,
          tipo: 'entrada' as const,
          qtd: Number(qtdLiquida.toFixed(4)),
          origem: 'os',
          ref_id: os.id,
          motivo: `Estorno automático ao reabrir OS #${os.numero}`,
        }))

      if (estornos.length > 0) {
        const { error: estornoErr } = await supabase.from('estoque_movimentos').insert(estornos)
        if (estornoErr) {
          setSalvando(false)
          setErro(`Não foi possível estornar peças ao estoque: ${estornoErr.message}`)
          return
        }
        estornouEstoque = true
        const mapaEstorno = new Map(estornos.map((e) => [e.produto_id, e.qtd]))
        setProdutosList((prev) =>
          prev.map((p) =>
            mapaEstorno.has(p.id)
              ? { ...p, saldo: Number(p.saldo) + (mapaEstorno.get(p.id) ?? 0) }
              : p
          )
        )
      }
    }

    const { data, error } = await supabase
      .from('ordens_servico')
      .update({
        status: 'em_andamento',
        entregue_em: null,
      })
      .eq('id', os.id)
      .select('*')
      .single()

    setSalvando(false)
    if (error || !data) {
      setErro(error?.message ?? 'Erro ao reabrir OS.')
      return
    }

    setStatus('em_andamento')
    setOs((prev) => ({
      ...prev,
      ...data,
      status: 'em_andamento',
      entregue_em: null,
    }))
    setSucesso(
      estornouEstoque
        ? 'OS reaberta para edição e peças estornadas para o estoque.'
        : 'OS reaberta para edição.'
    )
    router.refresh()
  }

  function aoSelecionarProduto(prodId: string) {
    setItemProdutoId(prodId)
    const prod = produtosList.find((p) => p.id === prodId)
    if (prod) {
      setItemDesc(prod.nome)
      setItemPreco(formatCentsForInput(prod.preco_centavos))
    }
  }

  async function inserirItemNoBanco(params: {
    tipo: 'servico' | 'peca'
    produto_id: string | null
    descricao: string
    qtd: number
    preco_centavos: number
  }) {
    setSalvando(true)
    setErro(null)
    setSucesso(null)

    const { data, error } = await supabaseBrowser()
      .from('os_itens')
      .insert({
        os_id: os.id,
        tipo: params.tipo,
        produto_id: params.produto_id,
        descricao: params.descricao,
        qtd: params.qtd,
        preco_centavos: params.preco_centavos,
      })
      .select('*, produtos(nome, sku, unidade)')
      .single()

    setSalvando(false)
    if (error) {
      setErro(error.message)
      return false
    }

    setItens((prev) => [...prev, data])
    router.refresh()
    return true
  }

  async function adicionarItem(e: React.FormEvent) {
    e.preventDefault()
    const qtd = Number.parseFloat(itemQtd.replace(',', '.'))
    if (!itemDesc.trim() || !Number.isFinite(qtd) || qtd <= 0) {
      setErro('Informe descrição e quantidade válida para o item.')
      return
    }
    const ok = await inserirItemNoBanco({
      tipo: itemTipo,
      produto_id: itemTipo === 'peca' && itemProdutoId ? itemProdutoId : null,
      descricao: itemDesc.trim(),
      qtd,
      preco_centavos: parseCurrencyToCents(itemPreco),
    })
    if (ok) {
      setItemProdutoId('')
      setItemDesc('')
      setItemQtd('1')
      setItemPreco('0,00')
      setSucesso('Item adicionado à OS.')
    }
  }

  async function adicionarDoModalEstoque(prod: EstoqueModalProduto) {
    const ok = await inserirItemNoBanco({
      tipo: 'peca',
      produto_id: prod.id,
      descricao: prod.nome,
      qtd: 1,
      preco_centavos: prod.preco_centavos,
    })
    if (ok) {
      setEstoqueModalOpen(false)
      setSucesso(`Peça "${prod.nome}" adicionada à OS.`)
    }
  }

  function iniciarEdicaoItem(item: OsItem) {
    setEditItemId(item.id)
    setEditItemDesc(item.descricao)
    setEditItemQtd(String(Number(item.qtd)))
    setEditItemPreco(formatCentsForInput(item.preco_centavos))
    setErro(null)
  }

  async function salvarEdicaoItem(item: OsItem) {
    const qtd = Number.parseFloat(editItemQtd.replace(',', '.'))
    if (!editItemDesc.trim() || !Number.isFinite(qtd) || qtd <= 0) {
      setErro('Informe descrição e quantidade válida para o item.')
      return
    }

    setSalvando(true)
    setErro(null)
    setSucesso(null)

    const novoPreco = podeFinanceiro ? parseCurrencyToCents(editItemPreco) : item.preco_centavos

    const { data, error } = await supabaseBrowser()
      .from('os_itens')
      .update({
        descricao: editItemDesc.trim(),
        qtd,
        preco_centavos: novoPreco,
      })
      .eq('id', item.id)
      .select('*, produtos(nome, sku, unidade)')
      .single()

    setSalvando(false)
    if (error || !data) {
      setErro(error?.message ?? 'Erro ao atualizar item.')
      return
    }

    setItens((prev) => prev.map((it) => (it.id === item.id ? data : it)))
    setEditItemId(null)
    setSucesso('Item atualizado.')
    router.refresh()
  }

  async function removerItem(itemId: string) {
    setSalvando(true)
    setErro(null)
    const { error } = await supabaseBrowser().from('os_itens').delete().eq('id', itemId)
    setSalvando(false)
    if (error) {
      setErro(error.message)
      return
    }
    setItens((prev) => prev.filter((i) => i.id !== itemId))
    if (editItemId === itemId) setEditItemId(null)
    router.refresh()
  }

  async function entregarOs() {
    setSalvando(true)
    setErro(null)
    setSucesso(null)

    const { error } = await supabaseBrowser().rpc('entregar_os', { p_os: os.id })
    setSalvando(false)
    if (error) {
      setErro(error.message)
      return
    }

    setStatus('entregue')
    setOs((prev) => ({
      ...prev,
      status: 'entregue',
      entregue_em: new Date().toISOString(),
    }))
    setEditandoClienteEquip(false)
    setEditItemId(null)
    setSucesso('OS entregue e peças baixadas do estoque.')
    router.refresh()
  }

  async function registrarPagamento(e: React.FormEvent) {
    e.preventDefault()
    const valorCentavos = parseCurrencyToCents(pagtoValor)
    if (valorCentavos <= 0) {
      setErro('Informe um valor de pagamento maior que zero.')
      return
    }
    setSalvando(true)
    setErro(null)
    setSucesso(null)

    const { data, error } = await supabaseBrowser()
      .from('caixa_movimentos')
      .insert({
        tipo: 'entrada',
        categoria: 'os',
        forma_pagamento: pagtoForma,
        descricao: `Recebimento OS #${os.numero} — ${os.clientes?.nome ?? ''}`.trim(),
        valor_centavos: valorCentavos,
        os_id: os.id,
      })
      .select('id, tipo, forma_pagamento, valor_centavos, criado_em, descricao')
      .single()

    setSalvando(false)
    if (error) {
      setErro(error.message)
      return
    }

    setPagamentos((prev) => [data, ...prev])
    setMostrarPagto(false)
    setSucesso('Recebimento registrado no caixa.')
    router.refresh()
  }

  function imprimirOs() {
    setPrintedAtLabel(formatDateTime(new Date().toISOString()))
    requestAnimationFrame(() => window.print())
  }

  return (
    <>
      <OsPrintSheet
        config={config}
        numero={os.numero}
        status={status}
        createdAt={os.created_at}
        entregueEm={os.entregue_em}
        prazo={prazo}
        garantiaDias={Math.max(0, Number.parseInt(garantiaDias || '0', 10) || 0)}
        formaPagamento={formaPagamento}
        defeito={defeito}
        checklistEntrada={checklistParaImpressao}
        cliente={os.clientes}
        equipamento={os.equipamentos}
        itens={itens}
        pagamentos={pagamentos}
        subtotalCentavos={subtotalCentavos}
        descontoCentavos={descontoCentavos}
        totalCentavos={totalCentavos}
        totalPagoCentavos={totalPagoCentavos}
        saldoAPagar={saldoAPagar}
        showValues={podeFinanceiro}
        printedAtLabel={printedAtLabel}
      />

      <div className="mx-auto max-w-[1380px] space-y-4 print:hidden">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-steel pb-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/os"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel bg-white px-3 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Voltar
            </Link>
            <div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="font-mono text-xl font-semibold tracking-tight tabular-nums text-ink dark:text-slate-100">
                  OS #{os.numero}
                </h1>
                <span className={`text-xs font-semibold ${OS_STATUS_COLOR[os.status]}`}>
                  {OS_STATUS_LABEL[os.status]}
                </span>
                <span className="text-xs text-ink/60 dark:text-slate-400">
                  · Aberta em {formatDateTime(os.created_at)}
                  {os.entregue_em ? ` · Entregue em ${formatDateTime(os.entregue_em)}` : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setEstoqueModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel bg-white px-3 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
            >
              <Boxes size={15} aria-hidden="true" />
              Consultar estoque
            </button>
            <button
              type="button"
              onClick={imprimirOs}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel bg-white px-3 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
            >
              <Printer size={15} aria-hidden="true" />
              Imprimir
            </button>
            {podeEntregar && caixaDisponivel && (
              <button
                type="button"
                onClick={() => {
                  setPagtoForma(formaPagamento)
                  setPagtoValor(
                    podeFinanceiro
                      ? formatCentsForInput(saldoAPagar > 0 ? saldoAPagar : totalCentavos)
                      : '0,00'
                  )
                  setMostrarPagto((v) => !v)
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel bg-white px-3 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
              >
                <Receipt size={15} aria-hidden="true" />
                Registrar pagamento
              </button>
            )}
            {podeEditar && finalizada && (
              <button
                type="button"
                onClick={reabrirOs}
                disabled={salvando}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-50 px-3.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
              >
                <RotateCcw size={14} aria-hidden="true" />
                Reabrir OS
              </button>
            )}
            {podeEntregar && !finalizada && (
              <button
                type="button"
                onClick={entregarOs}
                disabled={salvando}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-petrol px-3.5 text-xs font-medium text-white hover:bg-petrol-dark disabled:opacity-60"
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                Entregar OS e baixar estoque
              </button>
            )}
          </div>
        </header>

        {finalizada && podeEditar && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/70 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
            <span>
              Esta OS está marcada como <strong>{OS_STATUS_LABEL[os.status]}</strong>. Reabra para
              editar dados, acrescentar peças/serviços ou aplicar desconto.
            </span>
            <button
              type="button"
              onClick={reabrirOs}
              disabled={salvando}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              <RotateCcw size={13} aria-hidden="true" />
              Reabrir OS agora
            </button>
          </div>
        )}

        {missingColsNotice && (
          <MigrationNotice tabela="ordens_servico (forma_pagamento) — execute 0003_os_clientes_campos.sql" />
        )}
        {erro && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
          >
            {erro}
          </p>
        )}
        {sucesso && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200">
            {sucesso}
          </p>
        )}

        {mostrarPagto && podeEntregar && caixaDisponivel && (
          <form
            onSubmit={registrarPagamento}
            className="grid items-end gap-3 rounded-xl border border-petrol/40 bg-white p-4 shadow-sm sm:grid-cols-[1fr_160px_auto] dark:border-sky-500/40 dark:bg-slate-900"
          >
            <label className="block text-xs">
              <span className="font-medium">Forma de pagamento</span>
              <select
                value={pagtoForma}
                onChange={(e) => setPagtoForma(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="font-medium">Valor recebido (R$)</span>
              <input
                type="text"
                required
                value={pagtoValor}
                onChange={(e) => setPagtoValor(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={salvando}
                className="h-9 rounded-lg bg-petrol px-4 text-xs font-medium text-white hover:bg-petrol-dark"
              >
                Confirmar entrada
              </button>
              <button
                type="button"
                onClick={() => setMostrarPagto(false)}
                className="h-9 rounded-lg border border-steel px-3 text-xs dark:border-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* Linha 1: Cliente/Equipamento + Dados técnicos em grid compacto */}
        <div className="grid gap-4 lg:grid-cols-12">
          <section className="flex flex-col justify-between gap-3 rounded-xl border border-steel bg-white p-4 shadow-sm lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
            {editandoClienteEquip && podeEditar && !finalizada ? (
              <form onSubmit={salvarClienteEquipamento} className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink dark:text-slate-100">
                    Alterar cliente / equipamento
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditandoClienteEquip(false)}
                    className="rounded p-1 text-ink/60 hover:bg-paper dark:text-slate-400 dark:hover:bg-slate-800"
                    aria-label="Fechar edição de cliente e equipamento"
                  >
                    <X size={14} />
                  </button>
                </div>

                {clientes.length > 0 && (
                  <label className="block">
                    <span className="font-medium">Cliente</span>
                    <select
                      value={editClienteId}
                      onChange={(e) => aoTrocarClienteEdit(e.target.value)}
                      className="mt-1 h-8 w-full rounded-lg border border-steel bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {clientes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="block">
                  <span className="font-medium">Equipamento vinculado</span>
                  <select
                    value={editEquipId}
                    onChange={(e) => aoTrocarEquipEdit(e.target.value)}
                    className="mt-1 h-8 w-full rounded-lg border border-steel bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {equipamentosDoClienteEdit.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {[eq.tipo, eq.marca, eq.modelo].filter(Boolean).join(' · ')}
                      </option>
                    ))}
                    <option value="__novo__">+ Cadastrar novo equipamento</option>
                    <option value="">Sem equipamento vinculado</option>
                  </select>
                </label>

                {(editEquipId === '__novo__' || Boolean(editEquipId)) && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="col-span-2 block">
                      <span className="font-medium">Tipo / Descrição *</span>
                      <input
                        type="text"
                        required
                        value={equipTipo}
                        onChange={(e) => setEquipTipo(e.target.value)}
                        placeholder="Ex: Motor trifásico 5 CV"
                        className="mt-0.5 h-8 w-full rounded-lg border border-steel bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <label className="block">
                      <span className="font-medium">Marca</span>
                      <input
                        type="text"
                        value={equipMarca}
                        onChange={(e) => setEquipMarca(e.target.value)}
                        className="mt-0.5 h-8 w-full rounded-lg border border-steel bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <label className="block">
                      <span className="font-medium">Modelo</span>
                      <input
                        type="text"
                        value={equipModelo}
                        onChange={(e) => setEquipModelo(e.target.value)}
                        className="mt-0.5 h-8 w-full rounded-lg border border-steel bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <label className="col-span-2 block">
                      <span className="font-medium">Série / Placa</span>
                      <input
                        type="text"
                        value={equipSerie}
                        onChange={(e) => setEquipSerie(e.target.value)}
                        className="mt-0.5 h-8 w-full rounded-lg border border-steel bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditandoClienteEquip(false)}
                    className="h-8 rounded-lg border border-steel px-2.5 text-xs dark:border-slate-700 dark:text-slate-200"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={salvando}
                    className="h-8 rounded-lg bg-petrol px-3 text-xs font-medium text-white hover:bg-petrol-dark disabled:opacity-60"
                  >
                    Salvar
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-ink/60 dark:text-slate-400">
                        Cliente
                      </p>
                      <p className="truncate font-semibold text-ink dark:text-slate-100">
                        {os.clientes?.nome ?? '—'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <WhatsAppButton phone={os.clientes?.telefone} compact />
                      {podeEditar && !finalizada && (
                        <button
                          type="button"
                          onClick={abrirEdicaoClienteEquip}
                          title="Editar cliente ou equipamento"
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-steel px-2 text-[11px] font-medium text-ink/80 hover:border-petrol hover:text-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400 dark:hover:text-sky-400"
                        >
                          <Pencil size={11} aria-hidden="true" />
                          Editar
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-ink/70 dark:text-slate-300">
                    {[os.clientes?.documento, os.clientes?.telefone].filter(Boolean).join(' · ') ||
                      'Sem documento/telefone'}
                  </p>
                  {(os.clientes?.endereco || os.clientes?.cidade) && (
                    <p className="mt-0.5 text-xs text-ink/65 dark:text-slate-400">
                      {[
                        os.clientes.endereco,
                        [os.clientes.cidade, os.clientes.estado].filter(Boolean).join('/'),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>

                <div className="border-t border-steel/60 pt-2.5 dark:border-slate-800">
                  <p className="text-[11px] font-medium text-ink/60 dark:text-slate-400">
                    Equipamento
                  </p>
                  <p className="text-sm font-medium">
                    {os.equipamentos
                      ? [os.equipamentos.tipo, os.equipamentos.marca, os.equipamentos.modelo]
                          .filter(Boolean)
                          .join(' · ')
                      : 'Não informado'}
                  </p>
                  {os.equipamentos?.serie_placa && (
                    <p className="font-mono text-xs text-ink/70 dark:text-slate-400">
                      Série / Placa: {os.equipamentos.serie_placa}
                    </p>
                  )}
                </div>
              </>
            )}
          </section>

          <form
            onSubmit={salvarDadosOs}
            className="space-y-3 rounded-xl border border-steel bg-white p-4 shadow-sm lg:col-span-8 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
              <label className="block text-xs">
                <span className="font-medium">Etapa</span>
                <select
                  value={status}
                  disabled={!podeMudarStatus || finalizada}
                  onChange={(e) => setStatus(e.target.value as OsStatus)}
                  className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
                >
                  {OS_STATUS_OPTIONS.map((opt) => (
                    <option
                      key={opt.value}
                      value={opt.value}
                      disabled={opt.value === 'entregue' && os.status !== 'entregue'}
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-medium">Forma de pagamento</span>
                <select
                  value={formaPagamento}
                  disabled={!podeEditar || finalizada}
                  onChange={(e) => setFormaPagamento(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-medium">Prazo</span>
                <input
                  type="date"
                  disabled={!podeEditar || finalizada}
                  value={prazo}
                  onChange={(e) => setPrazo(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm font-mono disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
                />
              </label>

              <label className="block text-xs">
                <span className="font-medium">Garantia (dias)</span>
                <input
                  type="number"
                  min={0}
                  disabled={!podeEditar || finalizada}
                  value={garantiaDias}
                  onChange={(e) => setGarantiaDias(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm font-mono disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
                />
              </label>

              {podeFinanceiro && (
                <label className="block text-xs">
                  <span className="font-medium">Desconto (R$)</span>
                  <input
                    type="text"
                    disabled={finalizada}
                    value={descontoInput}
                    onChange={(e) => setDescontoInput(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm font-mono tabular-nums disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
                  />
                </label>
              )}
            </div>

            <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
              <label className="block text-xs">
                <span className="font-medium">Defeito relatado / Diagnóstico</span>
                <textarea
                  rows={2}
                  disabled={!podeEditar || finalizada}
                  value={defeito}
                  onChange={(e) => setDefeito(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-steel bg-white px-3 py-1.5 text-sm disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
                />
              </label>

              {podeMudarStatus && !finalizada && (
                <button
                  type="submit"
                  disabled={salvando}
                  className="h-9 rounded-lg bg-petrol px-4 text-xs font-medium text-white whitespace-nowrap hover:bg-petrol-dark disabled:opacity-60"
                >
                  {salvando ? 'Salvando…' : 'Salvar alterações'}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-steel/60 pt-2 text-xs text-ink/75 dark:border-slate-800 dark:text-slate-300">
              <span className="font-medium text-ink dark:text-slate-200">Checklist:</span>
              {CHECKLIST_FIELDS.map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    disabled={!podeEditar || finalizada}
                    checked={Boolean(checklist[key])}
                    onChange={(e) =>
                      setChecklist((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="h-3.5 w-3.5 accent-petrol"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </form>
        </div>

        {/* Linha 2: Peças e Serviços + Resumo / Histórico */}
        <div className="grid gap-4 lg:grid-cols-12">
          <section className="space-y-3 rounded-xl border border-steel bg-white p-4 shadow-sm lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Peças e serviços ({itens.length})</h2>
              {podeEditar && !finalizada && (
                <button
                  type="button"
                  onClick={() => setEstoqueModalOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-steel px-2.5 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
                >
                  <Boxes size={13} aria-hidden="true" />
                  Selecionar peça do estoque
                </button>
              )}
            </div>

            {itens.length === 0 ? (
              <p className="py-3 text-xs text-ink/65 dark:text-slate-400">
                Nenhum serviço ou peça lançado nesta OS ainda.
              </p>
            ) : (
              <div className="max-h-72 overflow-x-auto overflow-y-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="sticky top-0 border-b border-steel bg-white text-xs text-ink/60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Tipo</th>
                      <th className="py-2 pr-3 font-medium">Descrição</th>
                      <th className="px-3 py-2 text-right font-medium">Qtd</th>
                      {podeFinanceiro && (
                        <>
                          <th className="px-3 py-2 text-right font-medium">Unitário</th>
                          <th className="py-2 pl-3 text-right font-medium">Subtotal</th>
                        </>
                      )}
                      {podeEditar && !finalizada && <th className="py-2 pl-2 text-right" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                    {itens.map((item) => {
                      const emEdicao = editItemId === item.id
                      return (
                        <tr key={item.id}>
                          <td className="py-2 pr-3 text-ink/70 dark:text-slate-400">
                            {item.tipo === 'peca' ? 'Peça' : 'Serviço'}
                          </td>
                          <td className="py-2 pr-3 font-medium">
                            {emEdicao ? (
                              <input
                                type="text"
                                value={editItemDesc}
                                onChange={(e) => setEditItemDesc(e.target.value)}
                                className="h-8 w-full min-w-[160px] rounded-md border border-steel bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                              />
                            ) : (
                              item.descricao
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {emEdicao ? (
                              <input
                                type="text"
                                value={editItemQtd}
                                onChange={(e) => setEditItemQtd(e.target.value)}
                                className="h-8 w-16 rounded-md border border-steel bg-white px-2 text-right font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                              />
                            ) : (
                              <>
                                {Number(item.qtd)} {item.produtos?.unidade ?? ''}
                              </>
                            )}
                          </td>
                          {podeFinanceiro && (
                            <>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">
                                {emEdicao ? (
                                  <input
                                    type="text"
                                    value={editItemPreco}
                                    onChange={(e) => setEditItemPreco(e.target.value)}
                                    className="h-8 w-24 rounded-md border border-steel bg-white px-2 text-right font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                  />
                                ) : (
                                  formatCurrency(item.preco_centavos)
                                )}
                              </td>
                              <td className="py-2 pl-3 text-right font-mono font-medium tabular-nums">
                                {emEdicao
                                  ? formatCurrency(
                                      Math.round(
                                        (Number.parseFloat(editItemQtd.replace(',', '.')) || 0) *
                                          parseCurrencyToCents(editItemPreco)
                                      )
                                    )
                                  : formatCurrency(Math.round(Number(item.qtd) * item.preco_centavos))}
                              </td>
                            </>
                          )}
                          {podeEditar && !finalizada && (
                            <td className="py-2 pl-2 text-right whitespace-nowrap">
                              {emEdicao ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => salvarEdicaoItem(item)}
                                    disabled={salvando}
                                    className="rounded p-1 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                                    aria-label={`Salvar ${item.descricao}`}
                                  >
                                    <Check size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditItemId(null)}
                                    className="rounded p-1 text-ink/50 hover:bg-paper dark:text-slate-400 dark:hover:bg-slate-800"
                                    aria-label="Cancelar edição"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => iniciarEdicaoItem(item)}
                                    className="rounded p-1 text-ink/50 hover:bg-paper hover:text-petrol dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-sky-400"
                                    aria-label={`Editar ${item.descricao}`}
                                  >
                                    <Pencil size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removerItem(item.id)}
                                    className="rounded p-1 text-ink/50 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                                    aria-label={`Remover ${item.descricao}`}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {podeEditar && !finalizada && (
              <form
                onSubmit={adicionarItem}
                className="grid items-end gap-2 border-t border-steel pt-3 sm:grid-cols-[100px_1fr_75px_105px_auto] dark:border-slate-800"
              >
                <label className="block text-xs">
                  <span className="font-medium">Tipo</span>
                  <select
                    value={itemTipo}
                    onChange={(e) => {
                      setItemTipo(e.target.value as 'servico' | 'peca')
                      setItemProdutoId('')
                      setItemDesc('')
                    }}
                    className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="servico">Serviço</option>
                    <option value="peca">Peça</option>
                  </select>
                </label>

                {itemTipo === 'peca' ? (
                  <label className="block text-xs">
                    <span className="font-medium">Produto do estoque</span>
                    <select
                      value={itemProdutoId}
                      onChange={(e) => aoSelecionarProduto(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="">Selecionar peça do estoque…</option>
                      {produtosList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome} (Saldo: {p.saldo} {p.unidade} ·{' '}
                          {formatCurrency(p.preco_centavos)})
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="block text-xs">
                    <span className="font-medium">Descrição do serviço *</span>
                    <input
                      type="text"
                      required
                      value={itemDesc}
                      onChange={(e) => setItemDesc(e.target.value)}
                      placeholder="Ex: Rebobinamento, troca de rolamento…"
                      className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </label>
                )}

                <label className="block text-xs">
                  <span className="font-medium">Qtd</span>
                  <input
                    type="text"
                    required
                    value={itemQtd}
                    onChange={(e) => setItemQtd(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2 text-xs font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </label>

                <label className="block text-xs">
                  <span className="font-medium">Valor (R$)</span>
                  <input
                    type="text"
                    required
                    value={itemPreco}
                    onChange={(e) => setItemPreco(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2 text-xs font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </label>

                <button
                  type="submit"
                  disabled={salvando}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-petrol px-3 text-xs font-medium text-white hover:bg-petrol-dark"
                >
                  <Plus size={14} aria-hidden="true" />
                  Adicionar
                </button>
              </form>
            )}
          </section>

          <div className="space-y-4 lg:col-span-4">
            {podeFinanceiro && (
              <section className="space-y-2.5 rounded-xl border border-steel bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">Resumo financeiro</h2>
                  {!finalizada && descontoPendenteSalvar && (
                    <button
                      type="button"
                      onClick={salvarDescontoRapido}
                      disabled={salvando}
                      className="rounded-md bg-petrol px-2.5 py-1 text-[11px] font-medium text-white hover:bg-petrol-dark disabled:opacity-60"
                    >
                      Salvar desconto
                    </button>
                  )}
                </div>
                <dl className="space-y-1.5 text-xs sm:text-sm">
                  <div className="flex justify-between">
                    <dt className="text-ink/70 dark:text-slate-400">Subtotal</dt>
                    <dd className="font-mono tabular-nums">{formatCurrency(subtotalCentavos)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-ink/70 dark:text-slate-400">Desconto (R$)</dt>
                    {!finalizada ? (
                      <dd>
                        <input
                          type="text"
                          value={descontoInput}
                          onChange={(e) => setDescontoInput(e.target.value)}
                          aria-label="Desconto em reais"
                          className="h-7 w-24 rounded-md border border-steel bg-white px-2 text-right font-mono text-xs tabular-nums text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-red-400"
                        />
                      </dd>
                    ) : (
                      <dd className="font-mono tabular-nums text-red-700 dark:text-red-400">
                        -{formatCurrency(descontoCentavos)}
                      </dd>
                    )}
                  </div>
                  <div className="flex justify-between border-t border-steel pt-1.5 font-semibold dark:border-slate-800">
                    <dt>Total da OS</dt>
                    <dd className="font-mono tabular-nums">{formatCurrency(totalCentavos)}</dd>
                  </div>
                  {caixaDisponivel && (
                    <>
                      <div className="flex justify-between">
                        <dt className="text-ink/70 dark:text-slate-400">Já pago</dt>
                        <dd className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(totalPagoCentavos)}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-medium">Saldo restante</dt>
                        <dd className="font-mono font-semibold tabular-nums">
                          {formatCurrency(saldoAPagar)}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>

                {pagamentos.length > 0 && (
                  <div className="border-t border-steel pt-2 dark:border-slate-800">
                    <p className="mb-1 text-[11px] font-medium text-ink/60 dark:text-slate-400">
                      Pagamentos registrados
                    </p>
                    <ul className="space-y-1 text-xs">
                      {pagamentos.map((p) => (
                        <li key={p.id} className="flex justify-between">
                          <span>
                            {PAYMENT_METHOD_LABEL[p.forma_pagamento] ?? p.forma_pagamento} ·{' '}
                            {formatDate(p.criado_em)}
                          </span>
                          <span className="font-mono font-medium tabular-nums">
                            {formatCurrency(p.valor_centavos)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            <section className="rounded-xl border border-steel bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-semibold">Histórico de etapas</h2>
              {initialHistorico.length === 0 ? (
                <p className="mt-2 text-xs text-ink/60 dark:text-slate-400">
                  Sem movimentações registradas.
                </p>
              ) : (
                <ul className="mt-2 max-h-44 divide-y divide-steel/60 overflow-y-auto text-xs dark:divide-slate-800">
                  {initialHistorico.map((h) => (
                    <li key={h.id} className="py-2">
                      <p className="font-medium text-ink dark:text-slate-100">
                        {h.de ? `${OS_STATUS_LABEL[h.de]} → ` : ''}
                        {OS_STATUS_LABEL[h.para]}
                      </p>
                      <p className="mt-0.5 text-ink/65 dark:text-slate-400">
                        {formatDateTime(h.em)}
                        {h.profiles?.nome || h.profiles?.email
                          ? ` · ${h.profiles?.nome || h.profiles?.email}`
                          : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        <EstoqueModal
          open={estoqueModalOpen}
          onClose={() => setEstoqueModalOpen(false)}
          initialProdutos={produtosList}
          onSelectProduto={podeEditar && !finalizada ? adicionarDoModalEstoque : undefined}
        />
      </div>
    </>
  )
}
