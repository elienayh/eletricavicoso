'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Boxes,
  CheckCircle2,
  ClipboardPlus,
  Lock,
  LockOpen,
  Minus,
  PackageCheck,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react'
import { ClienteQuickForm, type ClienteRecord } from '@/components/ClienteQuickForm'
import { EstoqueModal, type EstoqueModalProduto } from '@/components/EstoqueModal'
import { MigrationNotice } from '@/components/MigrationNotice'
import { WhatsAppButton } from '@/components/WhatsAppButton'
import type {
  BalcaoEquipamento,
  BalcaoOsRow,
  CaixaSessao,
} from '@/lib/frente-caixa-data'
import {
  formatCentsForInput,
  formatCurrency,
  formatDate,
  formatDateTime,
  isMissingColumnError,
  onlyDigits,
  OS_STATUS_COLOR,
  OS_STATUS_LABEL,
  PAYMENT_METHODS,
  parseCurrencyToCents,
  ROLE_LABEL,
  type AppRole,
  type OsStatus,
} from '@/lib/format'
import { supabaseBrowser } from '@/lib/supabase/client'

type ModalTipo = null | 'f2_os' | 'f3_venda' | 'f4_servico'

interface ToastItem {
  id: number
  tipo: 'sucesso' | 'erro'
  texto: string
}

interface ItemRascunhoOs {
  uid: string
  tipo: 'servico' | 'peca'
  produto_id: string | null
  descricao: string
  qtd: number
  preco_centavos: number
}

interface ItemCarrinhoVenda {
  produto_id: string
  sku: string | null
  nome: string
  unidade: string
  preco_centavos: number
  qtd: number
  saldo_max: number
}

const CHECKLIST_CAMPOS = [
  ['carcaca_integra', 'Carcaça íntegra'],
  ['cabo_forca', 'Cabo / chicote'],
  ['parafusos_completos', 'Parafusos / tampas'],
  ['etiqueta_legivel', 'Etiqueta legível'],
] as const

function calcOsTotal(os: BalcaoOsRow): number {
  const bruto = (os.os_itens ?? []).reduce(
    (acc, it) => acc + Math.round(Number(it.qtd) * it.preco_centavos),
    0
  )
  return Math.max(0, bruto - (os.desconto_centavos ?? 0))
}

function getPreferredPayment(os: BalcaoOsRow): string {
  if (typeof os.forma_pagamento === 'string' && os.forma_pagamento) return os.forma_pagamento
  const fromChecklist = os.checklist_entrada?.forma_pagamento
  if (typeof fromChecklist === 'string' && fromChecklist) return fromChecklist
  return 'pix'
}

export function FrenteDeCaixaBalcao({
  operadorNome,
  operadorEmail,
  role,
  initialOrdens,
  initialClientes,
  initialEquipamentos,
  initialProdutos,
  initialPagamentosPorOs,
  caixaDisponivel,
  sessaoDisponivel,
  initialSessao,
  garantiaPadraoDias,
}: {
  operadorNome: string | null
  operadorEmail: string | null
  role: AppRole
  initialOrdens: BalcaoOsRow[]
  initialClientes: ClienteRecord[]
  initialEquipamentos: BalcaoEquipamento[]
  initialProdutos: EstoqueModalProduto[]
  initialPagamentosPorOs: Record<string, number>
  caixaDisponivel: boolean
  sessaoDisponivel: boolean
  initialSessao: CaixaSessao | null
  garantiaPadraoDias: number
}) {
  const router = useRouter()
  const podeDesconto = role === 'admin' || role === 'atendente' || role === 'caixa'

  // Dados ao vivo
  const [ordens, setOrdens] = useState<BalcaoOsRow[]>(initialOrdens)
  const [clientes, setClientes] = useState<ClienteRecord[]>(initialClientes)
  const [equipamentos, setEquipamentos] = useState<BalcaoEquipamento[]>(initialEquipamentos)
  const [produtos, setProdutos] = useState<EstoqueModalProduto[]>(initialProdutos)
  const [pagamentosPorOs, setPagamentosPorOs] = useState<Record<string, number>>(
    initialPagamentosPorOs
  )
  const [sessao, setSessao] = useState<CaixaSessao | null>(initialSessao)
  const [sessaoFallbackAberta, setSessaoFallbackAberta] = useState(true)

  // Cabeçalho & busca global
  const [buscaGlobal, setBuscaGlobal] = useState('')
  const [filtroFila, setFiltroFila] = useState<'pendentes' | 'prontas' | 'em_andamento' | 'entregues'>(
    'pendentes'
  )

  // Modais & toasts
  const [modalAtivo, setModalAtivo] = useState<ModalTipo>(null)
  const [estoqueLookupOpen, setEstoqueLookupOpen] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [salvando, setSalvando] = useState(false)
  const [avisoMigracao, setAvisoMigracao] = useState<string | null>(null)

  const caixaAberto = sessaoDisponivel
    ? sessao?.status === 'aberto'
    : sessaoFallbackAberta

  const pushToast = useCallback((tipo: 'sucesso' | 'erro', texto: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    setToasts((prev) => [...prev, { id, tipo, texto }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 5500)
  }, [])

  // --- Estado F2: Nova OS ---
  const [osClienteId, setOsClienteId] = useState(initialClientes[0]?.id ?? '')
  const [osNovoClienteOpen, setOsNovoClienteOpen] = useState(false)
  const [osEquipId, setOsEquipId] = useState('')
  const [osNovoEquipOpen, setOsNovoEquipOpen] = useState(false)
  const [osEquipTipo, setOsEquipTipo] = useState('')
  const [osEquipMarca, setOsEquipMarca] = useState('')
  const [osEquipModelo, setOsEquipModelo] = useState('')
  const [osEquipSerie, setOsEquipSerie] = useState('')
  const [osDefeito, setOsDefeito] = useState('')
  const [osPrazo, setOsPrazo] = useState('')
  const [osGarantia, setOsGarantia] = useState(String(garantiaPadraoDias))
  const [osFormaPag, setOsFormaPag] = useState('pix')
  const [osChecklist, setOsChecklist] = useState<Record<string, boolean>>({
    carcaca_integra: true,
    cabo_forca: true,
    parafusos_completos: true,
    etiqueta_legivel: true,
  })
  const [osItens, setOsItens] = useState<ItemRascunhoOs[]>([])
  const [osServDesc, setOsServDesc] = useState('')
  const [osServQtd, setOsServQtd] = useState('1')
  const [osServPreco, setOsServPreco] = useState('0,00')

  // --- Estado F3: Venda rápida de peças ---
  const [vendaBuscaPeca, setVendaBuscaPeca] = useState('')
  const [vendaCarrinho, setVendaCarrinho] = useState<ItemCarrinhoVenda[]>([])
  const [vendaForma, setVendaForma] = useState('pix')
  const [vendaDesconto, setVendaDesconto] = useState('0,00')
  const [vendaClienteId, setVendaClienteId] = useState('')

  // --- Estado F4 Unificado: Controle de Serviço (Recebimento + Entrega) ---
  const [srvBusca, setSrvBusca] = useState('')
  const [srvFiltroModal, setSrvFiltroModal] = useState<'pendentes' | 'prontas' | 'todos'>('pendentes')
  const [srvOsId, setSrvOsId] = useState('')
  const [srvRegistrarPag, setSrvRegistrarPag] = useState(true)
  const [srvForma, setSrvForma] = useState('pix')
  const [srvValor, setSrvValor] = useState('0,00')
  const [srvEntregar, setSrvEntregar] = useState(false)
  const [srvRetiradoPor, setSrvRetiradoPor] = useState('')
  const [srvMarcarPronta, setSrvMarcarPronta] = useState(false)

  const aplicarSelecaoServico = useCallback(
    (alvo: BalcaoOsRow | null) => {
      if (!alvo) {
        setSrvOsId('')
        setSrvRegistrarPag(false)
        setSrvValor('0,00')
        setSrvEntregar(false)
        setSrvRetiradoPor('')
        setSrvMarcarPronta(false)
        return
      }
      const tot = calcOsTotal(alvo)
      const pago = pagamentosPorOs[alvo.id] ?? 0
      const restante = Math.max(0, tot - pago)
      setSrvOsId(alvo.id)
      setSrvForma(getPreferredPayment(alvo))
      setSrvRegistrarPag(restante > 0)
      setSrvValor(formatCentsForInput(restante))
      setSrvEntregar(alvo.status === 'pronta')
      setSrvRetiradoPor('')
      setSrvMarcarPronta(false)
    },
    [pagamentosPorOs]
  )

  const abrirModalF2 = useCallback((clientePreSelecionadoId?: string) => {
    if (clientePreSelecionadoId) {
      setOsClienteId(clientePreSelecionadoId)
      setOsEquipId('')
    }
    setModalAtivo('f2_os')
  }, [])

  const abrirModalF3 = useCallback((produtoInicial?: EstoqueModalProduto) => {
    if (produtoInicial) {
      if (produtoInicial.saldo <= 0) {
        pushToast('erro', `${produtoInicial.nome} está sem saldo em estoque.`)
      } else {
        setVendaCarrinho((prev) => {
          const idx = prev.findIndex((i) => i.produto_id === produtoInicial.id)
          if (idx >= 0) {
            return prev.map((i, k) =>
              k === idx ? { ...i, qtd: Math.min(i.saldo_max, i.qtd + 1) } : i
            )
          }
          return [
            ...prev,
            {
              produto_id: produtoInicial.id,
              sku: produtoInicial.sku,
              nome: produtoInicial.nome,
              unidade: produtoInicial.unidade,
              preco_centavos: produtoInicial.preco_centavos,
              qtd: 1,
              saldo_max: produtoInicial.saldo,
            },
          ]
        })
      }
    }
    setModalAtivo('f3_venda')
  }, [pushToast])

  const abrirModalF4 = useCallback(
    (osPre?: BalcaoOsRow) => {
      const alvo =
        osPre ??
        ordens.find((o) => o.status === 'pronta') ??
        ordens.find((o) => {
          if (o.status === 'cancelada') return false
          const tot = calcOsTotal(o)
          const pago = pagamentosPorOs[o.id] ?? 0
          return o.status !== 'entregue' || (tot > 0 && pago < tot)
        }) ??
        ordens.find((o) => o.status !== 'cancelada') ??
        null

      setSrvFiltroModal(osPre ? 'todos' : 'pendentes')
      aplicarSelecaoServico(alvo)
      setModalAtivo('f4_servico')
    },
    [ordens, pagamentosPorOs, aplicarSelecaoServico]
  )

  // Atalhos de teclado F2, F3, F4, Escape
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'F2') {
        e.preventDefault()
        abrirModalF2()
      } else if (e.key === 'F3') {
        e.preventDefault()
        abrirModalF3()
      } else if (e.key === 'F4') {
        e.preventDefault()
        abrirModalF4()
      } else if (e.key === 'Escape') {
        if (estoqueLookupOpen) {
          setEstoqueLookupOpen(false)
        } else if (modalAtivo) {
          setModalAtivo(null)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [abrirModalF2, abrirModalF3, abrirModalF4, estoqueLookupOpen, modalAtivo])

  // Busca global rápida
  const buscaGlobalResults = useMemo(() => {
    const q = buscaGlobal.trim().toLowerCase()
    const qDigits = onlyDigits(buscaGlobal)
    if (!q) return { pecas: [] as EstoqueModalProduto[], clientes: [] as ClienteRecord[] }

    const pecas = produtos
      .filter(
        (p) => p.nome.toLowerCase().includes(q) || Boolean(p.sku?.toLowerCase().includes(q))
      )
      .slice(0, 4)

    const clientesMatch = clientes
      .filter(
        (c) =>
          c.nome.toLowerCase().includes(q) ||
          (qDigits.length >= 3 && onlyDigits(c.documento ?? '').includes(qDigits))
      )
      .slice(0, 4)

    return { pecas, clientes: clientesMatch }
  }, [buscaGlobal, produtos, clientes])

  // Contagens operacionais e Fila de Controle de Serviços
  const filaContagens = useMemo(() => {
    let pendentes = 0
    let prontas = 0
    let emAndamento = 0
    let entregues = 0

    for (const os of ordens) {
      if (os.status === 'cancelada') continue
      const tot = calcOsTotal(os)
      const pago = pagamentosPorOs[os.id] ?? 0
      const temDebito = tot > 0 && pago < tot

      if (os.status !== 'entregue' || temDebito) pendentes += 1
      if (os.status === 'pronta') prontas += 1
      if (
        os.status === 'em_andamento' ||
        os.status === 'aguardando_peca' ||
        os.status === 'aprovada' ||
        os.status === 'orcamento' ||
        os.status === 'aguardando_aprovacao'
      ) {
        emAndamento += 1
      }
      if (os.status === 'entregue') entregues += 1
    }

    return { pendentes, prontas, em_andamento: emAndamento, entregues }
  }, [ordens, pagamentosPorOs])

  const filaOrdens = useMemo(() => {
    const q = buscaGlobal.trim().toLowerCase()
    const qDigits = onlyDigits(buscaGlobal)

    return ordens.filter((os) => {
      if (os.status === 'cancelada') return false
      const pago = pagamentosPorOs[os.id] ?? 0
      const tot = calcOsTotal(os)
      const temDebito = tot > 0 && pago < tot

      if (filtroFila === 'pendentes') {
        if (os.status === 'entregue' && !temDebito) return false
      } else if (filtroFila === 'prontas') {
        if (os.status !== 'pronta') return false
      } else if (filtroFila === 'em_andamento') {
        if (
          os.status !== 'em_andamento' &&
          os.status !== 'aguardando_peca' &&
          os.status !== 'aprovada' &&
          os.status !== 'orcamento' &&
          os.status !== 'aguardando_aprovacao'
        ) {
          return false
        }
      } else if (filtroFila === 'entregues') {
        if (os.status !== 'entregue') return false
      }

      if (!q) return true
      const equipStr = os.equipamentos
        ? [os.equipamentos.tipo, os.equipamentos.marca, os.equipamentos.modelo]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
        : ''
      const docDigits = onlyDigits(os.clientes?.documento ?? '')
      return (
        String(os.numero).includes(q) ||
        Boolean(os.clientes?.nome.toLowerCase().includes(q)) ||
        (qDigits.length >= 3 && docDigits.includes(qDigits)) ||
        equipStr.includes(q) ||
        Boolean(os.defeito_relatado?.toLowerCase().includes(q))
      )
    })
  }, [ordens, filtroFila, buscaGlobal, pagamentosPorOs])

  // Abrir / fechar caixa (Supabase)
  async function alternarStatusCaixa() {
    if (!sessaoDisponivel) {
      setSessaoFallbackAberta((v) => !v)
      setAvisoMigracao('caixa_sessoes (execute 0004_frente_caixa_pdv.sql)')
      pushToast(
        'sucesso',
        !sessaoFallbackAberta
          ? 'Caixa marcado como Aberto neste terminal.'
          : 'Caixa marcado como Fechado neste terminal.'
      )
      return
    }

    setSalvando(true)
    const supabase = supabaseBrowser()
    if (caixaAberto && sessao) {
      const { data, error } = await supabase
        .from('caixa_sessoes')
        .update({ status: 'fechado', fechado_em: new Date().toISOString() })
        .eq('id', sessao.id)
        .select('id, status, aberto_em, fechado_em')
        .single()
      setSalvando(false)
      if (error) {
        pushToast('erro', error.message)
        return
      }
      setSessao(data as CaixaSessao)
      pushToast('sucesso', 'Caixa fechado com sucesso.')
    } else {
      const { data, error } = await supabase
        .from('caixa_sessoes')
        .insert({ status: 'aberto' })
        .select('id, status, aberto_em, fechado_em')
        .single()
      setSalvando(false)
      if (error) {
        pushToast('erro', error.message)
        return
      }
      setSessao(data as CaixaSessao)
      pushToast('sucesso', 'Caixa aberto para atendimento.')
    }
    router.refresh()
  }

  // --- Handlers F2: Nova OS ---
  const osClienteSel = useMemo(
    () => clientes.find((c) => c.id === osClienteId) ?? null,
    [clientes, osClienteId]
  )
  const osEquipsDoCliente = useMemo(
    () => equipamentos.filter((e) => e.cliente_id === osClienteId),
    [equipamentos, osClienteId]
  )

  function handleClienteCriadoNaOs(novo: ClienteRecord, missingCols: boolean) {
    if (missingCols) setAvisoMigracao('clientes (execute 0003_os_clientes_campos.sql)')
    setClientes((prev) => [...prev, novo].sort((a, b) => a.nome.localeCompare(b.nome)))
    setOsClienteId(novo.id)
    setOsEquipId('')
    setOsNovoClienteOpen(false)
    pushToast('sucesso', `Cliente ${novo.nome} cadastrado e vinculado à OS.`)
  }

  function adicionarServicoOs() {
    const qtd = Number.parseFloat(osServQtd.replace(',', '.'))
    if (!osServDesc.trim() || !Number.isFinite(qtd) || qtd <= 0) return
    setOsItens((prev) => [
      ...prev,
      {
        uid: `srv-${Date.now()}-${Math.random()}`,
        tipo: 'servico',
        produto_id: null,
        descricao: osServDesc.trim(),
        qtd,
        preco_centavos: parseCurrencyToCents(osServPreco),
      },
    ])
    setOsServDesc('')
    setOsServQtd('1')
    setOsServPreco('0,00')
  }

  async function salvarNovaOs(e: React.FormEvent) {
    e.preventDefault()
    if (!osClienteId) {
      pushToast('erro', 'Selecione ou cadastre um cliente antes de abrir a OS.')
      return
    }
    setSalvando(true)
    const supabase = supabaseBrowser()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    let eqIdFinal: string | null = osEquipId || null
    let novoEq: BalcaoEquipamento | null = null

    if (osNovoEquipOpen && osEquipTipo.trim()) {
      const { data: eqData, error: eqErr } = await supabase
        .from('equipamentos')
        .insert({
          cliente_id: osClienteId,
          tipo: osEquipTipo.trim(),
          marca: osEquipMarca.trim() || null,
          modelo: osEquipModelo.trim() || null,
          serie_placa: osEquipSerie.trim() || null,
        })
        .select('id, cliente_id, tipo, marca, modelo, serie_placa')
        .single()
      if (eqErr) {
        setSalvando(false)
        pushToast('erro', eqErr.message)
        return
      }
      novoEq = eqData
      setEquipamentos((prev) => [eqData, ...prev])
      eqIdFinal = eqData.id
    }

    const basePayload = {
      cliente_id: osClienteId,
      equipamento_id: eqIdFinal,
      status: 'em_andamento' as OsStatus,
      defeito_relatado: osDefeito.trim() || null,
      prazo: osPrazo || null,
      garantia_dias: Math.max(0, Number.parseInt(osGarantia || '0', 10) || 0),
      checklist_entrada: osChecklist,
      forma_pagamento: osFormaPag || null,
      criado_por: user?.id ?? null,
    }

    let { data: osCriada, error: osErr } = await supabase
      .from('ordens_servico')
      .insert(basePayload)
      .select('*')
      .single()

    if (osErr && isMissingColumnError(osErr)) {
      setAvisoMigracao('ordens_servico.forma_pagamento (execute 0003_os_clientes_campos.sql)')
      const { forma_pagamento: _fp, ...semForma } = basePayload
      const retry = await supabase
        .from('ordens_servico')
        .insert({
          ...semForma,
          checklist_entrada: { ...osChecklist, forma_pagamento: osFormaPag },
        })
        .select('*')
        .single()
      osCriada = retry.data
      osErr = retry.error
    }

    if (osErr || !osCriada) {
      setSalvando(false)
      pushToast('erro', osErr?.message ?? 'Erro ao abrir ordem de serviço.')
      return
    }

    if (osItens.length > 0) {
      const { error: itErr } = await supabase.from('os_itens').insert(
        osItens.map((it) => ({
          os_id: osCriada.id,
          tipo: it.tipo,
          produto_id: it.produto_id,
          descricao: it.descricao,
          qtd: it.qtd,
          preco_centavos: it.preco_centavos,
        }))
      )
      if (itErr) {
        setSalvando(false)
        pushToast('erro', `OS #${osCriada.numero} criada, erro nos itens: ${itErr.message}`)
        return
      }
    }

    const cl = clientes.find((c) => c.id === osClienteId) ?? null
    const eq = novoEq ?? equipamentos.find((item) => item.id === eqIdFinal) ?? null

    const novaLinha: BalcaoOsRow = {
      ...(osCriada as unknown as BalcaoOsRow),
      clientes: cl
        ? { id: cl.id, nome: cl.nome, documento: cl.documento, telefone: cl.telefone }
        : null,
      equipamentos: eq
        ? { id: eq.id, tipo: eq.tipo, marca: eq.marca, modelo: eq.modelo }
        : null,
      os_itens: osItens.map((i) => ({ qtd: i.qtd, preco_centavos: i.preco_centavos })),
    }

    setOrdens((prev) => [novaLinha, ...prev])
    setSalvando(false)
    setOsDefeito('')
    setOsPrazo('')
    setOsEquipId('')
    setOsNovoEquipOpen(false)
    setOsEquipTipo('')
    setOsEquipMarca('')
    setOsEquipModelo('')
    setOsEquipSerie('')
    setOsItens([])
    setModalAtivo(null)
    setFiltroFila('em_andamento')
    pushToast(
      'sucesso',
      `OS #${osCriada.numero} registrada e enviada para Serviços em andamento.`
    )
    router.refresh()
  }

  // --- Handlers F3: Venda Rápida de Peças ---
  const produtosParaVenda = useMemo(() => {
    const q = vendaBuscaPeca.trim().toLowerCase()
    if (!q) return produtos
    return produtos.filter(
      (p) => p.nome.toLowerCase().includes(q) || Boolean(p.sku?.toLowerCase().includes(q))
    )
  }, [produtos, vendaBuscaPeca])

  const vendaBruto = useMemo(
    () => vendaCarrinho.reduce((acc, it) => acc + Math.round(it.qtd * it.preco_centavos), 0),
    [vendaCarrinho]
  )
  const vendaDescontoCentavos = podeDesconto ? parseCurrencyToCents(vendaDesconto) : 0
  const vendaTotal = Math.max(0, vendaBruto - vendaDescontoCentavos)

  function adicionarPecaCarrinho(p: EstoqueModalProduto) {
    if (p.saldo <= 0) {
      pushToast('erro', `${p.nome} está sem saldo disponível em estoque.`)
      return
    }
    setVendaCarrinho((prev) => {
      const existe = prev.find((i) => i.produto_id === p.id)
      if (existe) {
        if (existe.qtd + 1 > p.saldo) {
          pushToast('erro', `Saldo máximo em estoque para ${p.nome}: ${p.saldo} ${p.unidade}.`)
          return prev
        }
        return prev.map((i) => (i.produto_id === p.id ? { ...i, qtd: i.qtd + 1 } : i))
      }
      return [
        ...prev,
        {
          produto_id: p.id,
          sku: p.sku,
          nome: p.nome,
          unidade: p.unidade,
          preco_centavos: p.preco_centavos,
          qtd: 1,
          saldo_max: p.saldo,
        },
      ]
    })
  }

  async function concluirVendaBalcao(e: React.FormEvent) {
    e.preventDefault()
    if (vendaCarrinho.length === 0) {
      pushToast('erro', 'Adicione ao menos uma peça ao carrinho.')
      return
    }
    if (!caixaAberto) {
      pushToast('erro', 'Abra o caixa no cabeçalho antes de concluir a venda.')
      return
    }

    setSalvando(true)
    const supabase = supabaseBrowser()
    const clienteNome = clientes.find((c) => c.id === vendaClienteId)?.nome ?? null

    const { error: rpcErr } = await supabase.rpc('registrar_venda_balcao', {
      p_itens: vendaCarrinho.map((i) => ({ produto_id: i.produto_id, qtd: i.qtd })),
      p_forma_pagamento: vendaForma,
      p_desconto_centavos: vendaDescontoCentavos,
      p_cliente_nome: clienteNome,
    })

    if (rpcErr) {
      const rpcMissing =
        rpcErr.code === '42883' ||
        rpcErr.code === 'PGRST202' ||
        rpcErr.message.includes('Could not find the function')

      if (!rpcMissing) {
        setSalvando(false)
        pushToast('erro', rpcErr.message)
        return
      }

      // Fallback seguro com tabelas já existentes (0001 + 0002)
      setAvisoMigracao('registrar_venda_balcao (execute 0004_frente_caixa_pdv.sql)')
      const { error: estErr } = await supabase.from('estoque_movimentos').insert(
        vendaCarrinho.map((i) => ({
          produto_id: i.produto_id,
          tipo: 'saida',
          qtd: i.qtd,
          origem: 'balcao',
          motivo: clienteNome ? `Venda balcão — ${clienteNome}` : 'Venda balcão',
        }))
      )
      if (estErr) {
        setSalvando(false)
        pushToast('erro', estErr.message)
        return
      }

      if (vendaTotal > 0 && caixaDisponivel) {
        const resumo = vendaCarrinho
          .slice(0, 3)
          .map((i) => `${i.qtd}x ${i.nome}`)
          .join(', ')
        const { error: cxErr } = await supabase.from('caixa_movimentos').insert({
          tipo: 'entrada',
          categoria: 'venda',
          forma_pagamento: vendaForma,
          descricao: `Venda balcão: ${resumo}${clienteNome ? ` — ${clienteNome}` : ''}`,
          valor_centavos: vendaTotal,
          os_id: null,
        })
        if (cxErr) {
          setSalvando(false)
          pushToast('erro', cxErr.message)
          return
        }
      }
    }

    // Atualiza saldos locais do estoque imediatamente
    setProdutos((prev) =>
      prev.map((p) => {
        const vendido = vendaCarrinho.find((i) => i.produto_id === p.id)
        return vendido ? { ...p, saldo: Math.max(0, p.saldo - vendido.qtd) } : p
      })
    )

    setSalvando(false)
    setVendaCarrinho([])
    setVendaDesconto('0,00')
    setVendaClienteId('')
    setModalAtivo(null)
    pushToast(
      'sucesso',
      `Venda concluída (${formatCurrency(vendaTotal)}) com baixa automática no estoque.`
    )
    router.refresh()
  }

  // --- Handlers F4 Unificado: Pagamento (entrada/quitação) + Entrega ---
  const srvOsSel = useMemo(
    () => ordens.find((o) => o.id === srvOsId) ?? null,
    [ordens, srvOsId]
  )

  const srvOrdensLista = useMemo(() => {
    const q = srvBusca.trim().toLowerCase()
    return ordens.filter((o) => {
      if (o.status === 'cancelada') return false
      const tot = calcOsTotal(o)
      const pago = pagamentosPorOs[o.id] ?? 0
      const temDebito = tot > 0 && pago < tot

      if (srvFiltroModal === 'pendentes' && o.status === 'entregue' && !temDebito) {
        return false
      }
      if (srvFiltroModal === 'prontas' && o.status !== 'pronta') {
        return false
      }
      if (!q) return true
      const eq = o.equipamentos
        ? [o.equipamentos.tipo, o.equipamentos.marca, o.equipamentos.modelo]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
        : ''
      return (
        String(o.numero).includes(q) ||
        Boolean(o.clientes?.nome.toLowerCase().includes(q)) ||
        eq.includes(q)
      )
    })
  }, [ordens, srvBusca, srvFiltroModal, pagamentosPorOs])

  async function confirmarControleServico(e: React.FormEvent) {
    e.preventDefault()
    if (!srvOsSel) return

    const totalOs = calcOsTotal(srvOsSel)
    const jaPago = pagamentosPorOs[srvOsSel.id] ?? 0
    const restanteOs = Math.max(0, totalOs - jaPago)
    const podeEntregarAgora = srvOsSel.status !== 'entregue'
    const querEntregar = podeEntregarAgora && srvEntregar
    const centavos = srvRegistrarPag ? parseCurrencyToCents(srvValor) : 0
    const querPagar = srvRegistrarPag && centavos > 0

    if (!querPagar && !querEntregar && !srvMarcarPronta) {
      pushToast(
        'erro',
        'Informe um valor para pagamento, marque a entrega do equipamento ou atualize o status.'
      )
      return
    }

    if (querPagar && !caixaAberto) {
      pushToast('erro', 'Abra o caixa no cabeçalho antes de registrar pagamentos.')
      return
    }

    setSalvando(true)
    const supabase = supabaseBrowser()
    const agoraIso = new Date().toISOString()

    // 1) Entrega atômica primeiro (se falhar por estoque insuficiente, não lança valor no caixa)
    if (querEntregar) {
      const { error: entErr } = await supabase.rpc('entregar_os', { p_os: srvOsSel.id })
      if (entErr) {
        setSalvando(false)
        pushToast('erro', entErr.message)
        return
      }

      if (srvRetiradoPor.trim()) {
        await supabase
          .from('ordens_servico')
          .update({
            checklist_entrada: {
              ...(srvOsSel.checklist_entrada ?? {}),
              retirado_por: srvRetiradoPor.trim(),
            },
          })
          .eq('id', srvOsSel.id)
      }
    }

    // 2) Registro de pagamento (entrada, parcela ou quitação)
    if (querPagar) {
      const tipoPagDesc =
        centavos >= restanteOs && restanteOs > 0
          ? 'Quitação'
          : jaPago === 0
            ? 'Entrada / Pagamento'
            : 'Pagamento parcial'

      const { error: movErr } = await supabase.from('caixa_movimentos').insert({
        tipo: 'entrada',
        categoria: 'os',
        forma_pagamento: srvForma,
        descricao: `${tipoPagDesc} OS #${srvOsSel.numero} — ${srvOsSel.clientes?.nome ?? 'Cliente'}`,
        valor_centavos: centavos,
        os_id: srvOsSel.id,
      })

      if (movErr) {
        setSalvando(false)
        pushToast('erro', movErr.message)
        return
      }
    }

    // 3) Atualiza forma de pagamento e/ou status "pronta" quando aplicável
    const patch: Record<string, unknown> = {}
    if (querPagar) patch.forma_pagamento = srvForma
    if (!querEntregar && srvMarcarPronta && srvOsSel.status !== 'pronta' && srvOsSel.status !== 'entregue') {
      patch.status = 'pronta'
    }

    if (Object.keys(patch).length > 0) {
      const { error: updErr } = await supabase
        .from('ordens_servico')
        .update(patch)
        .eq('id', srvOsSel.id)

      if (updErr && isMissingColumnError(updErr)) {
        const fallbackPatch: Record<string, unknown> = {}
        if (querPagar) {
          fallbackPatch.checklist_entrada = {
            ...(srvOsSel.checklist_entrada ?? {}),
            forma_pagamento: srvForma,
          }
        }
        if (patch.status) fallbackPatch.status = patch.status
        if (Object.keys(fallbackPatch).length > 0) {
          await supabase.from('ordens_servico').update(fallbackPatch).eq('id', srvOsSel.id)
        }
      }
    }

    if (querPagar) {
      setPagamentosPorOs((prev) => ({
        ...prev,
        [srvOsSel.id]: (prev[srvOsSel.id] ?? 0) + centavos,
      }))
    }

    setOrdens((prev) =>
      prev.map((o) => {
        if (o.id !== srvOsSel.id) return o
        if (querEntregar) {
          return {
            ...o,
            status: 'entregue',
            entregue_em: agoraIso,
            forma_pagamento: querPagar ? srvForma : o.forma_pagamento,
          }
        }
        if (srvMarcarPronta && o.status !== 'entregue') {
          return {
            ...o,
            status: 'pronta',
            forma_pagamento: querPagar ? srvForma : o.forma_pagamento,
          }
        }
        return querPagar ? { ...o, forma_pagamento: srvForma } : o
      })
    )

    setSalvando(false)
    setModalAtivo(null)

    if (querPagar && querEntregar) {
      pushToast(
        'sucesso',
        `OS #${srvOsSel.numero}: recebido ${formatCurrency(centavos)} e equipamento entregue.`
      )
    } else if (querEntregar) {
      pushToast(
        'sucesso',
        `OS #${srvOsSel.numero} entregue ao cliente${restanteOs > 0 ? ` (saldo em aberto: ${formatCurrency(restanteOs)})` : ''}.`
      )
    } else if (querPagar) {
      const novoRestante = Math.max(0, totalOs - (jaPago + centavos))
      pushToast(
        'sucesso',
        `Recebimento de ${formatCurrency(centavos)} registrado na OS #${srvOsSel.numero}${
          novoRestante > 0 ? ` · Restante: ${formatCurrency(novoRestante)}` : ' · Quitada!'
        }`
      )
    } else {
      pushToast('sucesso', `OS #${srvOsSel.numero} marcada como Pronta para retirada.`)
    }

    router.refresh()
  }

  return (
    <div className="max-w-[1400px] space-y-5">
      {/* Cabeçalho Operacional */}
      <header className="space-y-3 rounded-xl border border-steel bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight text-ink dark:text-slate-100">
              Frente de Caixa — Balcão
            </h1>
            <p className="mt-0.5 text-xs text-ink/70 dark:text-slate-400">
              Operador: <strong className="text-ink dark:text-slate-100">{operadorNome || operadorEmail}</strong>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{ROLE_LABEL[role] ?? role}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span
                className={
                  caixaAberto
                    ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                    : 'font-semibold text-red-700 dark:text-red-400'
                }
              >
                Caixa {caixaAberto ? 'Aberto' : 'Fechado'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={alternarStatusCaixa}
              disabled={salvando}
              className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap transition ${
                caixaAberto
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25'
                  : 'border-red-300 bg-red-50 text-red-900 hover:bg-red-100 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25'
              }`}
            >
              {caixaAberto ? (
                <>
                  <LockOpen size={15} aria-hidden="true" />
                  Caixa Aberto (Fechar)
                </>
              ) : (
                <>
                  <Lock size={15} aria-hidden="true" />
                  Caixa Fechado (Abrir)
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setEstoqueLookupOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-steel bg-white px-3.5 text-sm font-medium text-ink whitespace-nowrap hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-sky-400"
            >
              <Boxes size={16} aria-hidden="true" />
              Consultar estoque
            </button>
          </div>
        </div>

        {/* Busca rápida global */}
        <div className="relative">
          <Search
            size={17}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/50 dark:text-slate-400"
          />
          <input
            type="search"
            value={buscaGlobal}
            onChange={(e) => setBuscaGlobal(e.target.value)}
            placeholder="Busca rápida global: nº da OS, nome ou CPF/CNPJ do cliente, código SKU ou nome da peça…"
            className="h-11 w-full rounded-lg border border-steel bg-paper/60 pl-10 pr-4 text-sm focus:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:bg-slate-800"
          />
        </div>

        {buscaGlobal.trim().length > 0 &&
          (buscaGlobalResults.pecas.length > 0 || buscaGlobalResults.clientes.length > 0) && (
            <div className="grid gap-3 border-t border-steel pt-3 text-xs sm:grid-cols-2 dark:border-slate-800">
              {buscaGlobalResults.pecas.length > 0 && (
                <div>
                  <p className="mb-1.5 font-semibold text-ink/70 dark:text-slate-300">
                    Peças no estoque
                  </p>
                  <ul className="divide-y divide-steel/60 rounded-lg border border-steel bg-paper/40 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-800/50">
                    {buscaGlobalResults.pecas.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2">
                        <div className="min-w-0">
                          <span className="block truncate font-medium text-ink dark:text-slate-100">
                            {p.nome}
                          </span>
                          <span className="font-mono text-ink/60 dark:text-slate-400">
                            {p.sku ? `${p.sku} · ` : ''}
                            Saldo: {p.saldo} {p.unidade} · {formatCurrency(p.preco_centavos)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => abrirModalF3(p)}
                          className="shrink-0 rounded-md bg-indigo-600 px-2.5 py-1.5 font-medium text-white whitespace-nowrap hover:bg-indigo-700"
                        >
                          Vender [F3]
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {buscaGlobalResults.clientes.length > 0 && (
                <div>
                  <p className="mb-1.5 font-semibold text-ink/70 dark:text-slate-300">
                    Clientes encontrados
                  </p>
                  <ul className="divide-y divide-steel/60 rounded-lg border border-steel bg-paper/40 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-800/50">
                    {buscaGlobalResults.clientes.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2">
                        <div className="min-w-0">
                          <span className="block truncate font-medium text-ink dark:text-slate-100">
                            {c.nome}
                          </span>
                          <span className="font-mono text-ink/60 dark:text-slate-400">
                            {c.documento || c.telefone || 'Sem documento'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => abrirModalF2(c.id)}
                          className="shrink-0 rounded-md border border-petrol px-2.5 py-1.5 font-medium text-petrol whitespace-nowrap hover:bg-paper dark:border-sky-400 dark:text-sky-400 dark:hover:bg-slate-800"
                        >
                          Nova OS [F2]
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
      </header>

      {avisoMigracao && <MigrationNotice tabela={avisoMigracao} />}
      {!caixaDisponivel && <MigrationNotice tabela="caixa_movimentos" />}

      {/* Painel de Ações Rápidas (Atalhos F2 - F4) */}
      <section aria-label="Atalhos principais do balcão">
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <button
            type="button"
            onClick={() => abrirModalF2()}
            className="group relative flex items-center justify-between gap-3 rounded-xl bg-amber-500 p-4 text-left text-slate-950 shadow-sm transition hover:bg-amber-600"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <kbd className="rounded bg-slate-950/15 px-1.5 py-0.5 font-mono text-[11px] font-bold">
                  F2
                </kbd>
                <span className="text-sm font-semibold">Dar Entrada em Serviço</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-950/80">
                Abrir nova OS compacta e enviar para Serviços em andamento.
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-950/12">
              <ClipboardPlus size={24} aria-hidden="true" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => abrirModalF3()}
            className="group relative flex items-center justify-between gap-3 rounded-xl bg-indigo-600 p-4 text-left text-white shadow-sm transition hover:bg-indigo-700"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <kbd className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[11px] font-bold">
                  F3
                </kbd>
                <span className="text-sm font-semibold">Venda Rápida de Peças</span>
              </div>
              <p className="mt-1.5 text-xs text-white/85">
                Carrinho PDV de balcão com baixa automática no estoque.
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <ShoppingCart size={24} aria-hidden="true" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => abrirModalF4()}
            className="group relative flex items-center justify-between gap-3 rounded-xl bg-emerald-600 p-4 text-left text-white shadow-sm transition hover:bg-emerald-700"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <kbd className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[11px] font-bold">
                  F4
                </kbd>
                <span className="text-sm font-semibold">Receber / Entregar Serviço</span>
              </div>
              <p className="mt-1.5 text-xs text-white/90">
                Registrar entrada, quitação, consultar débito e entregar motores.
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <PackageCheck size={24} aria-hidden="true" />
            </div>
          </button>
        </div>
      </section>

      {/* Controle de Serviços, Pagamentos e Entregas */}
      <section className="overflow-hidden rounded-xl border border-steel bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-steel px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-ink dark:text-slate-100">
              Controle de serviços e recebimentos
            </h2>
            <p className="text-xs text-ink/65 dark:text-slate-400">
              Acompanhe o que está em aberto, quanto cada cliente já pagou ou deve e confirme entregas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-steel bg-paper p-1 dark:border-slate-700 dark:bg-slate-800">
            {(
              [
                ['pendentes', `Em aberto / A receber (${filaContagens.pendentes})`],
                ['prontas', `Prontas (${filaContagens.prontas})`],
                ['em_andamento', `Em andamento (${filaContagens.em_andamento})`],
                ['entregues', `Entregues (${filaContagens.entregues})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFiltroFila(val)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                  filtroFila === val
                    ? 'bg-petrol text-white shadow-sm'
                    : 'text-ink/70 hover:text-ink dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filaOrdens.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-ink/70 dark:text-slate-400">
              Nenhuma ordem de serviço encontrada neste filtro.
            </p>
            <button
              type="button"
              onClick={() => abrirModalF2()}
              className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel px-3.5 text-sm font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
            >
              Dar entrada em nova OS [F2]
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-steel text-xs text-ink/60 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">OS</th>
                  <th className="px-4 py-3 font-medium">Cliente</th>
                  <th className="px-4 py-3 font-medium">Equipamento / Serviço</th>
                  <th className="px-4 py-3 font-medium">Etapa</th>
                  <th className="px-4 py-3 text-right font-medium">Pago / Deve</th>
                  <th className="px-5 py-3 text-right font-medium">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                {filaOrdens.map((os) => {
                  const totalIndividual = calcOsTotal(os)
                  const pago = pagamentosPorOs[os.id] ?? 0
                  const restante = Math.max(0, totalIndividual - pago)
                  const quitada = totalIndividual > 0 && restante === 0
                  const jaEntregue = os.status === 'entregue'
                  return (
                    <tr
                      key={os.id}
                      className="transition hover:bg-paper/60 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-5 py-3 font-mono tabular-nums">
                        <Link
                          href={`/os/${os.id}`}
                          className="font-semibold text-petrol hover:underline dark:text-sky-400"
                        >
                          #{os.numero}
                        </Link>
                        {os.prazo && (
                          <span className="block text-[11px] text-ink/55 dark:text-slate-400">
                            {formatDate(os.prazo)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-ink dark:text-slate-100">
                            {os.clientes?.nome ?? '—'}
                          </span>
                          <WhatsAppButton phone={os.clientes?.telefone} compact />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink/75 dark:text-slate-300">
                        <span className="block font-medium text-ink/90 dark:text-slate-100">
                          {os.equipamentos
                            ? [os.equipamentos.tipo, os.equipamentos.marca, os.equipamentos.modelo]
                                .filter(Boolean)
                                .join(' ')
                            : 'Serviço sem equipamento'}
                        </span>
                        {os.defeito_relatado && (
                          <span className="block max-w-xs truncate text-xs text-ink/60 dark:text-slate-400">
                            {os.defeito_relatado}
                          </span>
                        )}
                      </td>
                      <td className={`px-4 py-3 font-medium ${OS_STATUS_COLOR[os.status]}`}>
                        <span>{OS_STATUS_LABEL[os.status]}</span>
                        {jaEntregue && os.entregue_em && (
                          <span className="block font-mono text-[11px] font-normal text-ink/55 dark:text-slate-400">
                            {formatDate(os.entregue_em)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {totalIndividual === 0 ? (
                          <span className="font-sans text-ink/55 dark:text-slate-400">
                            Sem valor definido
                          </span>
                        ) : quitada ? (
                          <div>
                            <span className="font-sans font-semibold text-emerald-700 dark:text-emerald-400">
                              Quitada
                            </span>
                            <span className="block text-[11px] text-ink/60 dark:text-slate-400">
                              Pago {formatCurrency(pago)}
                            </span>
                          </div>
                        ) : (
                          <div>
                            <span className="font-semibold text-red-700 dark:text-red-400">
                              Deve {formatCurrency(restante)}
                            </span>
                            <span className="block text-[11px] text-ink/60 dark:text-slate-400">
                              {pago > 0
                                ? `Pago ${formatCurrency(pago)} de ${formatCurrency(totalIndividual)}`
                                : `Total ${formatCurrency(totalIndividual)}`}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {(!jaEntregue || restante > 0) && (
                            <button
                              type="button"
                              onClick={() => abrirModalF4(os)}
                              className="inline-flex h-8 items-center rounded-md bg-emerald-600 px-3 text-xs font-medium text-white whitespace-nowrap hover:bg-emerald-700"
                            >
                              {jaEntregue ? 'Receber saldo' : 'Receber / Entregar'}
                            </button>
                          )}
                          <Link
                            href={`/os/${os.id}`}
                            className="inline-flex h-8 items-center rounded-md border border-steel px-2.5 text-xs font-medium text-ink/80 whitespace-nowrap hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
                          >
                            Abrir
                          </Link>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MODAL [F2]: Dar Entrada em Serviço (Nova OS compacta) */}
      {modalAtivo === 'f2_os' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[1px] sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Dar entrada em serviço (Nova OS)"
        >
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-xl border border-steel bg-paper shadow-2xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
            <div className="flex items-center justify-between rounded-t-xl border-b border-steel bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h2 className="text-base font-semibold">
                  [F2] Dar Entrada em Serviço — Nova OS
                </h2>
                <p className="text-xs text-ink/65 dark:text-slate-400">
                  Cadastro rápido em página única · ao salvar, será encaminhada para Serviços em andamento.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEstoqueLookupOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-steel bg-white px-2.5 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Boxes size={14} aria-hidden="true" />
                  Consultar estoque
                </button>
                <button
                  type="button"
                  onClick={() => setModalAtivo(null)}
                  className="rounded-md p-1.5 text-ink/60 hover:bg-paper dark:text-slate-400 dark:hover:bg-slate-800"
                  aria-label="Fechar modal Nova OS"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {osNovoClienteOpen && (
                <section className="space-y-3 rounded-xl border border-petrol/40 bg-white p-4 shadow-sm dark:border-sky-500/40 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-steel pb-2 dark:border-slate-800">
                    <h3 className="text-sm font-semibold">Cadastro rápido de cliente</h3>
                    <button
                      type="button"
                      onClick={() => setOsNovoClienteOpen(false)}
                      className="text-xs text-ink/65 hover:text-ink dark:text-slate-400 dark:hover:text-slate-100"
                    >
                      Fechar
                    </button>
                  </div>
                  <ClienteQuickForm
                    compact
                    submitLabel="Salvar cliente e vincular à OS"
                    onSaved={handleClienteCriadoNaOs}
                    onCancel={() => setOsNovoClienteOpen(false)}
                  />
                </section>
              )}

              <form onSubmit={salvarNovaOs} className="grid gap-4 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  <section className="space-y-3 rounded-xl border border-steel bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-ink dark:text-slate-200">Cliente *</span>
                          <button
                            type="button"
                            onClick={() => setOsNovoClienteOpen((v) => !v)}
                            className="inline-flex items-center gap-1 font-medium text-petrol hover:underline dark:text-sky-400"
                          >
                            <UserPlus size={12} aria-hidden="true" />
                            {osNovoClienteOpen ? 'Ocultar cadastro' : 'Novo cliente'}
                          </button>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <select
                            required
                            value={osClienteId}
                            onChange={(e) => {
                              setOsClienteId(e.target.value)
                              setOsEquipId('')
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
                          <WhatsAppButton phone={osClienteSel?.telefone} compact />
                        </div>
                      </div>

                      <div className="text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-ink dark:text-slate-200">Equipamento</span>
                          <button
                            type="button"
                            onClick={() => setOsNovoEquipOpen((v) => !v)}
                            className="font-medium text-petrol hover:underline dark:text-sky-400"
                          >
                            {osNovoEquipOpen ? 'Selecionar existente' : '+ Novo equipamento'}
                          </button>
                        </div>
                        {!osNovoEquipOpen ? (
                          <select
                            value={osEquipId}
                            onChange={(e) => setOsEquipId(e.target.value)}
                            className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          >
                            <option value="">Sem equipamento específico</option>
                            {osEquipsDoCliente.map((eq) => (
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
                              value={osEquipTipo}
                              onChange={(e) => setOsEquipTipo(e.target.value)}
                              className="h-9 rounded-lg border border-steel bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                            />
                            <input
                              type="text"
                              placeholder="Marca"
                              value={osEquipMarca}
                              onChange={(e) => setOsEquipMarca(e.target.value)}
                              className="h-9 rounded-lg border border-steel bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                            />
                            <input
                              type="text"
                              placeholder="Modelo"
                              value={osEquipModelo}
                              onChange={(e) => setOsEquipModelo(e.target.value)}
                              className="h-9 rounded-lg border border-steel bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                            />
                            <input
                              type="text"
                              placeholder="Nº Série"
                              value={osEquipSerie}
                              onChange={(e) => setOsEquipSerie(e.target.value)}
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
                        value={osDefeito}
                        onChange={(e) => setOsDefeito(e.target.value)}
                        placeholder="Descreva o sintoma ou serviço…"
                        className="mt-1 w-full rounded-lg border border-steel bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-steel/60 pt-2 dark:border-slate-800">
                      <span className="text-xs font-medium text-ink/70 dark:text-slate-400">
                        Checklist:
                      </span>
                      {CHECKLIST_CAMPOS.map(([chave, rotulo]) => (
                        <label key={chave} className="inline-flex items-center gap-1.5 text-xs">
                          <input
                            type="checkbox"
                            checked={Boolean(osChecklist[chave])}
                            onChange={(e) =>
                              setOsChecklist((prev) => ({ ...prev, [chave]: e.target.checked }))
                            }
                            className="h-3.5 w-3.5 accent-petrol"
                          />
                          <span>{rotulo}</span>
                        </label>
                      ))}
                    </div>
                  </section>

                  <section className="space-y-2.5 rounded-xl border border-steel bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold">Peças e serviços iniciais</h3>
                      <button
                        type="button"
                        onClick={() => setEstoqueLookupOpen(true)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-steel px-2 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
                      >
                        <Boxes size={12} aria-hidden="true" />
                        Adicionar peça do estoque
                      </button>
                    </div>
                    <div className="grid items-end gap-2 sm:grid-cols-[1fr_65px_95px_auto]">
                      <input
                        type="text"
                        value={osServDesc}
                        onChange={(e) => setOsServDesc(e.target.value)}
                        placeholder="Serviço (mão de obra, rebobinamento…)"
                        className="h-9 rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        value={osServQtd}
                        onChange={(e) => setOsServQtd(e.target.value)}
                        aria-label="Quantidade"
                        className="h-9 rounded-lg border border-steel bg-white px-2 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        value={osServPreco}
                        onChange={(e) => setOsServPreco(e.target.value)}
                        aria-label="Valor"
                        className="h-9 rounded-lg border border-steel bg-white px-2 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={adicionarServicoOs}
                        className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-steel bg-paper px-3 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-sky-400"
                      >
                        <Plus size={14} aria-hidden="true" />
                        Incluir
                      </button>
                    </div>
                    {osItens.length > 0 && (
                      <div className="max-h-32 overflow-x-auto overflow-y-auto border-t border-steel/60 pt-2 dark:border-slate-800">
                        <table className="w-full text-left text-xs">
                          <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                            {osItens.map((it) => (
                              <tr key={it.uid}>
                                <td className="py-1 pr-2 font-medium">{it.descricao}</td>
                                <td className="px-2 py-1 text-right font-mono tabular-nums">
                                  {it.qtd}x
                                </td>
                                <td className="px-2 py-1 text-right font-mono tabular-nums">
                                  {formatCurrency(it.preco_centavos)}
                                </td>
                                <td className="py-1 pl-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOsItens((prev) => prev.filter((x) => x.uid !== it.uid))
                                    }
                                    className="p-1 text-ink/50 hover:text-red-700 dark:text-slate-400 dark:hover:text-red-400"
                                    aria-label={`Remover ${it.descricao}`}
                                  >
                                    <Trash2 size={12} />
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
                    <h3 className="text-sm font-semibold">Prazo, garantia e pagamento</h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-xs">
                        <span className="font-medium">Prazo previsto</span>
                        <input
                          type="date"
                          value={osPrazo}
                          onChange={(e) => setOsPrazo(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                      </label>
                      <label className="block text-xs">
                        <span className="font-medium">Garantia (dias)</span>
                        <input
                          type="number"
                          min={0}
                          value={osGarantia}
                          onChange={(e) => setOsGarantia(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                      </label>
                      <label className="block text-xs sm:col-span-2">
                        <span className="font-medium">Forma de pagamento prevista</span>
                        <select
                          value={osFormaPag}
                          onChange={(e) => setOsFormaPag(e.target.value)}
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

                    {osItens.length > 0 && (
                      <div className="flex items-center justify-between border-t border-steel pt-3 text-sm dark:border-slate-800">
                        <span className="text-ink/70 dark:text-slate-400">
                          Valor estimado desta OS
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          {formatCurrency(
                            osItens.reduce(
                              (acc, i) => acc + Math.round(i.qtd * i.preco_centavos),
                              0
                            )
                          )}
                        </span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={salvando || !osClienteId}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-petrol px-4 text-sm font-medium text-white hover:bg-petrol-dark disabled:opacity-50"
                    >
                      <CheckCircle2 size={16} aria-hidden="true" />
                      {salvando ? 'Salvando OS…' : 'Concluir e enviar para Serviços em andamento'}
                    </button>
                  </section>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL [F3]: Venda Rápida de Peças (Balcão) */}
      {modalAtivo === 'f3_venda' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[1px] sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Venda rápida de peças (Balcão)"
        >
          <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-xl border border-steel bg-paper shadow-2xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
            <div className="flex items-center justify-between rounded-t-xl border-b border-steel bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h2 className="text-base font-semibold">[F3] Venda Rápida de Peças (Balcão)</h2>
                <p className="text-xs text-ink/65 dark:text-slate-400">
                  Selecione as peças do estoque, escolha a forma de pagamento e dê baixa automática.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalAtivo(null)}
                className="rounded-md p-1.5 text-ink/60 hover:bg-paper dark:text-slate-400 dark:hover:bg-slate-800"
                aria-label="Fechar venda rápida"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12">
              {/* Catálogo de peças */}
              <section className="flex flex-col overflow-hidden rounded-xl border border-steel bg-white shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-steel p-3 dark:border-slate-800">
                  <div className="relative">
                    <Search
                      size={15}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/50 dark:text-slate-400"
                    />
                    <input
                      type="search"
                      autoFocus
                      value={vendaBuscaPeca}
                      onChange={(e) => setVendaBuscaPeca(e.target.value)}
                      placeholder="Buscar peça por nome ou SKU…"
                      className="h-9 w-full rounded-lg border border-steel bg-white pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>
                <div className="max-h-[420px] divide-y divide-steel/60 overflow-y-auto dark:divide-slate-800">
                  {produtosParaVenda.length === 0 ? (
                    <p className="p-6 text-center text-sm text-ink/65 dark:text-slate-400">
                      Nenhuma peça encontrada.
                    </p>
                  ) : (
                    produtosParaVenda.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-paper/60 dark:hover:bg-slate-800/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{p.nome}</p>
                          <p className="font-mono text-xs text-ink/65 dark:text-slate-400">
                            {p.sku ? `${p.sku} · ` : ''}
                            Saldo:{' '}
                            <span
                              className={
                                p.saldo <= 0 ? 'font-semibold text-red-700 dark:text-red-400' : ''
                              }
                            >
                              {p.saldo} {p.unidade}
                            </span>
                            {' · '}
                            {formatCurrency(p.preco_centavos)}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={p.saldo <= 0}
                          onClick={() => adicionarPecaCarrinho(p)}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-indigo-600 px-3 text-xs font-medium text-white whitespace-nowrap hover:bg-indigo-700 disabled:bg-steel disabled:text-ink/50 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
                        >
                          <Plus size={13} aria-hidden="true" />
                          Adicionar
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* Carrinho PDV */}
              <form
                onSubmit={concluirVendaBalcao}
                className="flex flex-col justify-between space-y-3 rounded-xl border border-steel bg-white p-4 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-steel pb-2 dark:border-slate-800">
                    <h3 className="text-sm font-semibold">
                      Carrinho ({vendaCarrinho.length}{' '}
                      {vendaCarrinho.length === 1 ? 'item' : 'itens'})
                    </h3>
                    {vendaCarrinho.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setVendaCarrinho([])}
                        className="text-xs text-red-700 hover:underline dark:text-red-400"
                      >
                        Limpar
                      </button>
                    )}
                  </div>

                  {vendaCarrinho.length === 0 ? (
                    <p className="py-6 text-center text-xs text-ink/60 dark:text-slate-400">
                      Clique em &ldquo;Adicionar&rdquo; nas peças ao lado para montar a venda.
                    </p>
                  ) : (
                    <div className="max-h-44 divide-y divide-steel/60 overflow-y-auto dark:divide-slate-800">
                      {vendaCarrinho.map((item) => (
                        <div
                          key={item.produto_id}
                          className="flex items-center justify-between gap-2 py-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">{item.nome}</p>
                            <p className="font-mono text-ink/60 dark:text-slate-400">
                              {formatCurrency(item.preco_centavos)} / {item.unidade}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setVendaCarrinho((prev) =>
                                  prev
                                    .map((i) =>
                                      i.produto_id === item.produto_id
                                        ? { ...i, qtd: i.qtd - 1 }
                                        : i
                                    )
                                    .filter((i) => i.qtd > 0)
                                )
                              }
                              className="flex h-7 w-7 items-center justify-center rounded border border-steel hover:bg-paper dark:border-slate-700 dark:hover:bg-slate-800"
                              aria-label="Diminuir quantidade"
                            >
                              <Minus size={12} />
                            </button>
                            <span className="w-7 text-center font-mono font-semibold tabular-nums">
                              {item.qtd}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setVendaCarrinho((prev) =>
                                  prev.map((i) =>
                                    i.produto_id === item.produto_id
                                      ? { ...i, qtd: Math.min(i.saldo_max, i.qtd + 1) }
                                      : i
                                  )
                                )
                              }
                              className="flex h-7 w-7 items-center justify-center rounded border border-steel hover:bg-paper dark:border-slate-700 dark:hover:bg-slate-800"
                              aria-label="Aumentar quantidade"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                          <span className="w-20 text-right font-mono font-semibold tabular-nums">
                            {formatCurrency(Math.round(item.qtd * item.preco_centavos))}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid gap-2.5 border-t border-steel pt-3 sm:grid-cols-2 dark:border-slate-800">
                    <label className="block text-xs">
                      <span className="font-medium">Cliente (opcional)</span>
                      <select
                        value={vendaClienteId}
                        onChange={(e) => setVendaClienteId(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        <option value="">Consumidor balcão</option>
                        {clientes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nome}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium">Desconto (R$)</span>
                      <input
                        type="text"
                        disabled={!podeDesconto}
                        value={vendaDesconto}
                        onChange={(e) => setVendaDesconto(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm font-mono tabular-nums disabled:bg-paper dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50"
                      />
                    </label>
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-medium">Forma de pagamento</span>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {PAYMENT_METHODS.map((m) => (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => setVendaForma(m.value)}
                          className={`h-8 rounded-lg border px-2 text-xs font-medium transition ${
                            vendaForma === m.value
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-steel bg-white text-ink hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-400'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-steel pt-3 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-ink/75 dark:text-slate-300">
                      Total desta venda
                    </span>
                    <span className="font-mono text-xl font-semibold tabular-nums text-ink dark:text-slate-100">
                      {formatCurrency(vendaTotal)}
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={salvando || vendaCarrinho.length === 0}
                    className="h-10 w-full rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {salvando ? 'Concluindo venda…' : 'Concluir venda e baixar estoque'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL UNIFICADO [F4]: Recebimento (Entrada / Quitação) e Entrega de Serviço */}
      {modalAtivo === 'f4_servico' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[1px] sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Controle de serviço: recebimento e entrega"
        >
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-xl border border-steel bg-paper shadow-2xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
            <div className="flex items-center justify-between rounded-t-xl border-b border-steel bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h2 className="text-base font-semibold">
                  [F4] Controle de Serviço — Pagamento e Entrega
                </h2>
                <p className="text-xs text-ink/65 dark:text-slate-400">
                  Lance entrada, quitação total ou parcial, confira quanto o cliente deve e entregue o equipamento.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalAtivo(null)}
                className="rounded-md p-1.5 text-ink/60 hover:bg-paper dark:text-slate-400 dark:hover:bg-slate-800"
                aria-label="Fechar controle de serviço"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12">
              {/* Lista lateral de ordens */}
              <section className="flex flex-col overflow-hidden rounded-xl border border-steel bg-white shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="space-y-2 border-b border-steel p-3 dark:border-slate-800">
                  <div className="relative">
                    <Search
                      size={15}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/50 dark:text-slate-400"
                    />
                    <input
                      type="search"
                      autoFocus
                      value={srvBusca}
                      onChange={(e) => setSrvBusca(e.target.value)}
                      placeholder="Buscar OS #nº, cliente ou motor…"
                      className="h-9 w-full rounded-lg border border-steel bg-white pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-paper p-1 dark:bg-slate-800">
                    {(
                      [
                        ['pendentes', 'Em aberto / Deve'],
                        ['prontas', 'Prontas'],
                        ['todos', 'Todas'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setSrvFiltroModal(val)}
                        className={`flex-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap transition ${
                          srvFiltroModal === val
                            ? 'bg-petrol text-white shadow-xs'
                            : 'text-ink/70 hover:text-ink dark:text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="max-h-[420px] divide-y divide-steel/60 overflow-y-auto dark:divide-slate-800">
                  {srvOrdensLista.length === 0 ? (
                    <p className="p-6 text-center text-sm text-ink/65 dark:text-slate-400">
                      Nenhuma OS encontrada neste filtro.
                    </p>
                  ) : (
                    srvOrdensLista.map((o) => {
                      const tot = calcOsTotal(o)
                      const pago = pagamentosPorOs[o.id] ?? 0
                      const rest = Math.max(0, tot - pago)
                      const quitada = tot > 0 && rest === 0
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => aplicarSelecaoServico(o)}
                          className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition ${
                            o.id === srvOsId
                              ? 'bg-emerald-500/10 dark:bg-emerald-500/15'
                              : 'hover:bg-paper/70 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-semibold text-petrol dark:text-sky-400">
                                #{o.numero}
                              </span>
                              <span className="truncate text-sm font-medium">
                                {o.clientes?.nome ?? '—'}
                              </span>
                            </div>
                            <span className="block truncate text-xs text-ink/60 dark:text-slate-400">
                              {OS_STATUS_LABEL[o.status]}
                              {o.equipamentos ? ` · ${o.equipamentos.tipo}` : ''}
                            </span>
                          </div>
                          <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                            {tot === 0 ? (
                              <span className="font-sans text-ink/50 dark:text-slate-500">—</span>
                            ) : quitada ? (
                              <span className="font-sans font-semibold text-emerald-700 dark:text-emerald-400">
                                Quitada
                              </span>
                            ) : (
                              <>
                                <span className="block font-semibold text-red-700 dark:text-red-400">
                                  Deve {formatCurrency(rest)}
                                </span>
                                {pago > 0 && (
                                  <span className="block text-[10px] text-ink/60 dark:text-slate-400">
                                    Pago {formatCurrency(pago)}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </button>
                      )
                    })
                  )}
                </div>
              </section>

              {/* Painel direito: resumo, pagamento e entrega */}
              <form
                onSubmit={confirmarControleServico}
                className="flex flex-col justify-between space-y-4 rounded-xl border border-steel bg-white p-5 shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-slate-900"
              >
                {!srvOsSel ? (
                  <p className="py-12 text-center text-sm text-ink/65 dark:text-slate-400">
                    Selecione uma ordem de serviço ao lado para registrar pagamento ou entrega.
                  </p>
                ) : (
                  (() => {
                    const totalOs = calcOsTotal(srvOsSel)
                    const pagoOs = pagamentosPorOs[srvOsSel.id] ?? 0
                    const restOs = Math.max(0, totalOs - pagoOs)
                    const jaEntregue = srvOsSel.status === 'entregue'
                    const centavosDigitados = srvRegistrarPag ? parseCurrencyToCents(srvValor) : 0
                    const vaiPagar = srvRegistrarPag && centavosDigitados > 0
                    const vaiEntregar = !jaEntregue && srvEntregar

                    let rotuloBotao = 'Selecione uma ação abaixo'
                    if (vaiPagar && vaiEntregar) {
                      rotuloBotao = `Receber ${formatCurrency(centavosDigitados)} e Entregar OS`
                    } else if (vaiPagar) {
                      rotuloBotao = `Registrar pagamento de ${formatCurrency(centavosDigitados)}`
                    } else if (vaiEntregar) {
                      rotuloBotao = 'Confirmar entrega do equipamento'
                    } else if (srvMarcarPronta && !jaEntregue) {
                      rotuloBotao = 'Marcar como Pronta para retirada'
                    }

                    return (
                      <>
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-steel pb-3 dark:border-slate-800">
                            <div>
                              <p className="font-mono text-base font-semibold">
                                OS #{srvOsSel.numero} · {srvOsSel.clientes?.nome ?? 'Cliente'}
                              </p>
                              <p className="text-xs text-ink/65 dark:text-slate-400">
                                <span className={`font-semibold ${OS_STATUS_COLOR[srvOsSel.status]}`}>
                                  {OS_STATUS_LABEL[srvOsSel.status]}
                                </span>
                                {srvOsSel.equipamentos
                                  ? ` · ${[
                                      srvOsSel.equipamentos.tipo,
                                      srvOsSel.equipamentos.marca,
                                      srvOsSel.equipamentos.modelo,
                                    ]
                                      .filter(Boolean)
                                      .join(' ')}`
                                  : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <WhatsAppButton phone={srvOsSel.clientes?.telefone} />
                              <Link
                                href={`/os/${srvOsSel.id}`}
                                className="inline-flex h-8 items-center rounded-md border border-steel px-2.5 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200"
                              >
                                Ver OS completa
                              </Link>
                            </div>
                          </div>

                          {/* Resumo individual: Valor / Já pago / Deve */}
                          <dl className="grid grid-cols-3 gap-2 rounded-lg border border-steel/80 bg-paper/50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/70">
                            <div>
                              <dt className="text-ink/65 dark:text-slate-400">Total da OS</dt>
                              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                                {formatCurrency(totalOs)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-ink/65 dark:text-slate-400">Já pago / Entrada</dt>
                              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                                {formatCurrency(pagoOs)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-ink/65 dark:text-slate-400">Ainda deve</dt>
                              <dd
                                className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                                  restOs > 0
                                    ? 'text-red-700 dark:text-red-400'
                                    : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                {restOs > 0 ? formatCurrency(restOs) : 'Quitada'}
                              </dd>
                            </div>
                          </dl>

                          {/* Bloco 1: Pagamento */}
                          <div className="space-y-3 rounded-xl border border-steel/80 p-3.5 dark:border-slate-800">
                            <label className="flex items-center justify-between gap-2 text-xs font-semibold">
                              <span className="inline-flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={srvRegistrarPag}
                                  onChange={(e) => setSrvRegistrarPag(e.target.checked)}
                                  className="h-4 w-4 accent-emerald-600"
                                />
                                Registrar recebimento agora (à vista, entrada ou parcela)
                              </span>
                              {restOs > 0 && srvRegistrarPag && (
                                <span className="flex items-center gap-1.5 font-normal">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSrvValor(formatCentsForInput(Math.round(restOs / 2)))
                                    }
                                    className="rounded border border-steel px-2 py-0.5 text-[11px] font-medium hover:border-petrol dark:border-slate-700"
                                  >
                                    50% entrada
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSrvValor(formatCentsForInput(restOs))}
                                    className="rounded border border-steel px-2 py-0.5 text-[11px] font-medium hover:border-petrol dark:border-slate-700"
                                  >
                                    Total restante
                                  </button>
                                </span>
                              )}
                            </label>

                            {srvRegistrarPag && (
                              <div className="space-y-3 pt-1">
                                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                                  {PAYMENT_METHODS.map((m) => (
                                    <button
                                      key={m.value}
                                      type="button"
                                      onClick={() => setSrvForma(m.value)}
                                      className={`h-8 rounded-lg border px-2 text-xs font-medium transition ${
                                        srvForma === m.value
                                          ? 'border-emerald-600 bg-emerald-600 text-white'
                                          : 'border-steel bg-white text-ink hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                      }`}
                                    >
                                      {m.label}
                                    </button>
                                  ))}
                                </div>

                                <label className="block text-xs font-medium">
                                  Valor recebido agora (R$)
                                  <input
                                    type="text"
                                    value={srvValor}
                                    onChange={(e) => setSrvValor(e.target.value)}
                                    className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-base font-mono font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                  />
                                </label>
                              </div>
                            )}
                          </div>

                          {/* Bloco 2: Entrega do equipamento */}
                          <div className="space-y-2.5 rounded-xl border border-steel/80 p-3.5 dark:border-slate-800">
                            {jaEntregue ? (
                              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                Equipamento já entregue ao cliente em{' '}
                                {formatDateTime(srvOsSel.entregue_em)}.
                              </p>
                            ) : (
                              <>
                                <label className="flex items-center gap-2 text-xs font-semibold">
                                  <input
                                    type="checkbox"
                                    checked={srvEntregar}
                                    onChange={(e) => {
                                      setSrvEntregar(e.target.checked)
                                      if (e.target.checked) setSrvMarcarPronta(false)
                                    }}
                                    className="h-4 w-4 accent-petrol"
                                  />
                                  <span>
                                    Entregar motor / equipamento agora (marcar OS como Entregue)
                                  </span>
                                </label>

                                {srvEntregar ? (
                                  <label className="block pt-1 text-xs font-medium">
                                    Retirado por / Observação da entrega (opcional)
                                    <input
                                      type="text"
                                      value={srvRetiradoPor}
                                      onChange={(e) => setSrvRetiradoPor(e.target.value)}
                                      placeholder="Ex: Próprio cliente, portador autorizado…"
                                      className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                    />
                                  </label>
                                ) : (
                                  srvOsSel.status !== 'pronta' && (
                                    <label className="flex items-center gap-2 pt-1 text-xs text-ink/75 dark:text-slate-300">
                                      <input
                                        type="checkbox"
                                        checked={srvMarcarPronta}
                                        onChange={(e) => setSrvMarcarPronta(e.target.checked)}
                                        className="h-3.5 w-3.5 accent-emerald-600"
                                      />
                                      <span>
                                        Apenas marcar etapa como &ldquo;Pronta para retirada&rdquo;
                                      </span>
                                    </label>
                                  )
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={
                            salvando || (!vaiPagar && !vaiEntregar && (!srvMarcarPronta || jaEntregue))
                          }
                          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <PackageCheck size={16} aria-hidden="true" />
                          {salvando ? 'Salvando…' : rotuloBotao}
                        </button>
                      </>
                    )
                  })()
                )}
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal de consulta rápida de estoque */}
      <EstoqueModal
        open={estoqueLookupOpen}
        onClose={() => setEstoqueLookupOpen(false)}
        initialProdutos={produtos}
        onSelectProduto={(prod) => {
          setEstoqueLookupOpen(false)
          if (modalAtivo === 'f2_os') {
            setOsItens((prev) => [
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
          } else {
            abrirModalF3(prod)
          }
        }}
      />

      {/* Toasts de feedback ágil */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${
                t.tipo === 'sucesso'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-950/90 dark:text-emerald-100'
                  : 'border-red-300 bg-red-50 text-red-950 dark:border-red-500/40 dark:bg-red-950/90 dark:text-red-100'
              }`}
            >
              <span>{t.texto}</span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
                aria-label="Fechar notificação"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
