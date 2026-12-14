'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Plus,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react'
import { MigrationNotice } from '@/components/MigrationNotice'
import {
  formatCurrency,
  formatDate,
  OS_STATUS_COLOR,
  OS_STATUS_LABEL,
  type OsStatus,
} from '@/lib/format'

export interface AdminOsRow {
  id: string
  numero: number
  status: OsStatus
  defeito_relatado: string | null
  desconto_centavos: number
  prazo: string | null
  created_at: string
  entregue_em: string | null
  clientes: { nome: string } | null
  equipamentos: { tipo: string; marca: string | null; modelo: string | null } | null
  os_itens: { qtd: number; preco_centavos: number }[]
}

export interface AdminCaixaRow {
  id: string
  tipo: 'entrada' | 'saida'
  categoria: string
  valor_centavos: number
  os_id: string | null
  criado_em: string
}

export interface AdminSaldoRow {
  produto_id: string
  nome: string
  estoque_minimo: number
  saldo: number
}

function calcOsTotal(os: AdminOsRow): number {
  const bruto = (os.os_itens ?? []).reduce(
    (acc, it) => acc + Math.round(Number(it.qtd) * it.preco_centavos),
    0
  )
  return Math.max(0, bruto - (os.desconto_centavos ?? 0))
}

function formatVariation(atual: number, anterior: number): string {
  if (anterior === 0) return atual > 0 ? '+100%' : '0%'
  const pct = Math.round(((atual - anterior) / anterior) * 100)
  return `${pct >= 0 ? '+' : ''}${pct}%`
}

export function AdminDashboardClient({
  ordens,
  movimentos,
  saldos,
  totalClientes,
  caixaDisponivel,
}: {
  ordens: AdminOsRow[]
  movimentos: AdminCaixaRow[]
  saldos: AdminSaldoRow[]
  totalClientes: number
  caixaDisponivel: boolean
}) {
  const [periodo, setPeriodo] = useState<'hoje' | '7d' | '30d' | '90d' | 'tudo'>('30d')
  const [statusFiltro, setStatusFiltro] = useState<
    'todas' | 'em_andamento' | 'pronta' | 'entregue' | 'orcamento'
  >('todas')
  const [modoGrafico, setModoGrafico] = useState<'diario' | 'mensal'>('diario')
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  const limite = useMemo(() => {
    const agora = new Date()
    if (periodo === 'tudo') return null
    if (periodo === 'hoje') {
      return new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())
    }
    const dias = periodo === '7d' ? 7 : periodo === '30d' ? 30 : 90
    return new Date(agora.getTime() - dias * 86400000)
  }, [periodo])

  // Pagamentos vinculados por OS (todo o histórico para apurar saldo em aberto real)
  const pagamentosPorOs = useMemo(() => {
    const map = new Map<string, number>()
    for (const m of movimentos) {
      if (m.tipo === 'entrada' && m.os_id) {
        map.set(m.os_id, (map.get(m.os_id) ?? 0) + m.valor_centavos)
      }
    }
    return map
  }, [movimentos])

  const ordensFiltradas = useMemo(() => {
    return ordens.filter((o) => {
      if (limite && new Date(o.created_at) < limite) return false
      if (statusFiltro === 'em_andamento') {
        return (
          o.status === 'em_andamento' ||
          o.status === 'aguardando_peca' ||
          o.status === 'aprovada'
        )
      }
      if (statusFiltro === 'orcamento') {
        return o.status === 'orcamento' || o.status === 'aguardando_aprovacao'
      }
      if (statusFiltro !== 'todas' && o.status !== statusFiltro) return false
      return true
    })
  }, [ordens, limite, statusFiltro])

  const movimentosFiltrados = useMemo(() => {
    return limite ? movimentos.filter((m) => new Date(m.criado_em) >= limite) : movimentos
  }, [movimentos, limite])

  // 6 KPIs principais
  const contasAReceber = useMemo(() => {
    return ordensFiltradas
      .filter((o) => o.status !== 'cancelada')
      .reduce((acc, o) => {
        const tot = calcOsTotal(o)
        const pago = pagamentosPorOs.get(o.id) ?? 0
        return acc + Math.max(0, tot - pago)
      }, 0)
  }, [ordensFiltradas, pagamentosPorOs])

  const totalEntradas = useMemo(
    () =>
      movimentosFiltrados
        .filter((m) => m.tipo === 'entrada')
        .reduce((acc, m) => acc + m.valor_centavos, 0),
    [movimentosFiltrados]
  )

  const totalSaidas = useMemo(
    () =>
      movimentosFiltrados
        .filter((m) => m.tipo === 'saida')
        .reduce((acc, m) => acc + m.valor_centavos, 0),
    [movimentosFiltrados]
  )

  const qtdVendasEntradas = useMemo(
    () => movimentosFiltrados.filter((m) => m.tipo === 'entrada').length,
    [movimentosFiltrados]
  )

  const totalPecasEstoque = useMemo(
    () => saldos.reduce((acc, s) => acc + Math.max(0, Number(s.saldo)), 0),
    [saldos]
  )

  const estoqueBaixo = useMemo(
    () => saldos.filter((s) => Number(s.saldo) <= Number(s.estoque_minimo)),
    [saldos]
  )

  const osConcluidas = useMemo(
    () =>
      ordensFiltradas.filter((o) => o.status === 'entregue' || o.status === 'pronta').length,
    [ordensFiltradas]
  )

  // Resumo comparativo mensal (Mês Atual vs Mês Anterior)
  const comparativoMensal = useMemo(() => {
    const now = new Date()
    const startAtual = new Date(now.getFullYear(), now.getMonth(), 1)
    const startAnterior = new Date(now.getFullYear(), now.getMonth() - 1, 1)

    const movAtual = movimentos.filter((m) => new Date(m.criado_em) >= startAtual)
    const movAnterior = movimentos.filter((m) => {
      const d = new Date(m.criado_em)
      return d >= startAnterior && d < startAtual
    })

    const entAtual = movAtual
      .filter((m) => m.tipo === 'entrada')
      .reduce((a, m) => a + m.valor_centavos, 0)
    const entAnt = movAnterior
      .filter((m) => m.tipo === 'entrada')
      .reduce((a, m) => a + m.valor_centavos, 0)

    const saiAtual = movAtual
      .filter((m) => m.tipo === 'saida')
      .reduce((a, m) => a + m.valor_centavos, 0)
    const saiAnt = movAnterior
      .filter((m) => m.tipo === 'saida')
      .reduce((a, m) => a + m.valor_centavos, 0)

    const osAtual = ordens.filter((o) => new Date(o.created_at) >= startAtual)
    const osAnt = ordens.filter((o) => {
      const d = new Date(o.created_at)
      return d >= startAnterior && d < startAtual
    })

    const mesNomeAtual = startAtual.toLocaleDateString('pt-BR', { month: 'long' })
    const mesNomeAnt = startAnterior.toLocaleDateString('pt-BR', { month: 'long' })

    return {
      mesNomeAtual,
      mesNomeAnt,
      entAtual,
      entAnt,
      saiAtual,
      saiAnt,
      saldoAtual: entAtual - saiAtual,
      saldoAnt: entAnt - saiAnt,
      osAbertasAtual: osAtual.length,
      osAbertasAnt: osAnt.length,
      osEntreguesAtual: osAtual.filter((o) => o.status === 'entregue').length,
    }
  }, [movimentos, ordens])

  // Série do gráfico de evolução (Diário 14 dias ou Mensal 6 meses)
  const serieGrafico = useMemo(() => {
    const now = new Date()
    const pontos: { label: string; fullLabel: string; entradas: number; saidas: number }[] = []

    if (modoGrafico === 'diario') {
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
        const inicio = new Date(d.getFullYear(), d.getMonth(), d.getDate())
        const fim = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)

        let entradas = 0
        let saidas = 0
        for (const m of movimentos) {
          const md = new Date(m.criado_em)
          if (md >= inicio && md < fim) {
            if (m.tipo === 'entrada') entradas += m.valor_centavos
            else saidas += m.valor_centavos
          }
        }

        pontos.push({
          label: d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
          fullLabel: d.toLocaleDateString('pt-BR', {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
          }),
          entradas,
          saidas,
        })
      }
    } else {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const inicio = new Date(d.getFullYear(), d.getMonth(), 1)
        const fim = new Date(d.getFullYear(), d.getMonth() + 1, 1)

        let entradas = 0
        let saidas = 0
        for (const m of movimentos) {
          const md = new Date(m.criado_em)
          if (md >= inicio && md < fim) {
            if (m.tipo === 'entrada') entradas += m.valor_centavos
            else saidas += m.valor_centavos
          }
        }

        pontos.push({
          label: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
          fullLabel: d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
          entradas,
          saidas,
        })
      }
    }

    return pontos
  }, [movimentos, modoGrafico])

  const maxGrafico = useMemo(() => {
    const m = Math.max(
      ...serieGrafico.map((p) => Math.max(p.entradas, p.saidas)),
      10000 // piso visual de R$ 100,00 para escala limpa
    )
    return m
  }, [serieGrafico])

  const chartW = 680
  const chartH = 220
  const padL = 12
  const padR = 12
  const padT = 16
  const padB = 28
  const plotW = chartW - padL - padR
  const plotH = chartH - padT - padB
  const stepW = plotW / Math.max(1, serieGrafico.length)
  const barW = Math.min(18, Math.max(8, stepW * 0.28))

  return (
    <div className="max-w-[1440px] space-y-6">
      {/* Cabeçalho e Filtros */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-slate-100">
            Painel Gerencial
          </h1>
          <p className="mt-0.5 text-sm text-ink/65 dark:text-slate-400">
            Visão financeira consolidada, vendas, estoque e desempenho das ordens de serviço.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/caixa"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-sky-600 bg-white px-4 text-sm font-medium text-sky-700 shadow-xs whitespace-nowrap transition hover:bg-sky-50 dark:border-sky-500 dark:bg-slate-900 dark:text-sky-400 dark:hover:bg-slate-800"
          >
            <Store size={16} aria-hidden="true" />
            Frente de Caixa (PDV)
          </Link>
          <Link
            href="/os?nova=1"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-600 px-4 text-sm font-medium text-white shadow-xs whitespace-nowrap transition hover:bg-blue-700"
          >
            <Plus size={16} aria-hidden="true" />
            Nova OS
          </Link>
        </div>
      </header>

      {/* Filtros de Período e Status */}
      <section
        aria-label="Filtros do painel"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-steel bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-ink/65 dark:text-slate-400 px-1">
            Período:
          </span>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-paper p-1 dark:bg-slate-800">
            {(
              [
                ['hoje', 'Hoje'],
                ['7d', '7 dias'],
                ['30d', '30 dias'],
                ['90d', '90 dias'],
                ['tudo', 'Todo período'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setPeriodo(val)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                  periodo === val
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-ink/70 hover:text-ink dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-ink/65 dark:text-slate-400 px-1">
            Status OS:
          </span>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-paper p-1 dark:bg-slate-800">
            {(
              [
                ['todas', 'Todas'],
                ['orcamento', 'Orçamento'],
                ['em_andamento', 'Em andamento'],
                ['pronta', 'Prontas'],
                ['entregue', 'Entregues'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFiltro(val)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                  statusFiltro === val
                    ? 'bg-slate-800 text-white shadow-xs dark:bg-slate-600'
                    : 'text-ink/70 hover:text-ink dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {!caixaDisponivel && <MigrationNotice tabela="caixa_movimentos" />}

      {/* Linha de 6 Cards Coloridos de Indicadores Totais */}
      <section
        aria-label="Indicadores principais"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        <Link
          href="/os?status=pronta"
          className="flex items-center justify-between gap-3 rounded-xl bg-emerald-500 p-4 text-white shadow-sm transition hover:bg-emerald-600"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/90 truncate">Contas a Receber</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums tracking-tight">
              {formatCurrency(contasAReceber)}
            </p>
            <p className="mt-1 text-[11px] text-white/85 truncate">OS em aberto/prontas</p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/25">
            <ArrowDownLeft size={22} aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/caixa?visao=extrato"
          className="flex items-center justify-between gap-3 rounded-xl bg-red-500 p-4 text-white shadow-sm transition hover:bg-red-600"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/90 truncate">Contas a Pagar / Saídas</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums tracking-tight">
              {formatCurrency(totalSaidas)}
            </p>
            <p className="mt-1 text-[11px] text-white/85 truncate">
              {estoqueBaixo.length} alertas de estoque
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/25">
            <ArrowUpRight size={22} aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/estoque"
          className="flex items-center justify-between gap-3 rounded-xl bg-sky-500 p-4 text-white shadow-sm transition hover:bg-sky-600"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/90 truncate">Peças em Estoque</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums tracking-tight">
              {totalPecasEstoque.toLocaleString('pt-BR')}
            </p>
            <p className="mt-1 text-[11px] text-white/85 truncate">
              {saldos.length} itens cadastrados
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/25">
            <Boxes size={22} aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/clientes"
          className="flex items-center justify-between gap-3 rounded-xl bg-slate-700 p-4 text-white shadow-sm transition hover:bg-slate-800"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/90 truncate">Clientes</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums tracking-tight">
              {totalClientes}
            </p>
            <p className="mt-1 text-[11px] text-white/85 truncate">Cadastros ativos</p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <Users size={22} aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/caixa?visao=extrato"
          className="flex items-center justify-between gap-3 rounded-xl bg-indigo-600 p-4 text-white shadow-sm transition hover:bg-indigo-700"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/90 truncate">Total de Vendas</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums tracking-tight">
              {formatCurrency(totalEntradas)}
            </p>
            <p className="mt-1 text-[11px] text-white/85 truncate">
              {qtdVendasEntradas} recebimentos
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/25">
            <ShoppingBag size={22} aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/os?status=entregue"
          className="flex items-center justify-between gap-3 rounded-xl bg-amber-500 p-4 text-slate-950 shadow-sm transition hover:bg-amber-400"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">OS Concluídas</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums tracking-tight">
              {osConcluidas}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-900/80 truncate">
              de {ordensFiltradas.length} no filtro
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950/15 ring-1 ring-slate-950/20">
            <CheckCircle2 size={22} aria-hidden="true" />
          </div>
        </Link>
      </section>

      {/* Resumo Comparativo Mensal (Esquerda) + Gráfico de Evolução (Direita) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-xl border border-steel bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 space-y-4">
          <div className="border-b border-steel pb-3 dark:border-slate-800">
            <h2 className="text-base font-semibold text-ink dark:text-slate-100">
              Resumo comparativo mensal
            </h2>
            <p className="text-xs text-ink/65 dark:text-slate-400 capitalize">
              {comparativoMensal.mesNomeAtual} frente a {comparativoMensal.mesNomeAnt}
            </p>
          </div>

          <dl className="divide-y divide-steel/70 text-sm dark:divide-slate-800">
            <div className="flex items-center justify-between py-2.5">
              <div>
                <dt className="font-medium text-ink dark:text-slate-200">Entradas / Receitas</dt>
                <dd className="text-xs text-ink/60 dark:text-slate-400">
                  Mês anterior: <span className="font-mono tabular-nums">{formatCurrency(comparativoMensal.entAnt)}</span>
                </dd>
              </div>
              <div className="text-right">
                <span className="block font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(comparativoMensal.entAtual)}
                </span>
                <span className="font-mono text-xs text-ink/65 dark:text-slate-400">
                  {formatVariation(comparativoMensal.entAtual, comparativoMensal.entAnt)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <div>
                <dt className="font-medium text-ink dark:text-slate-200">Saídas / Despesas</dt>
                <dd className="text-xs text-ink/60 dark:text-slate-400">
                  Mês anterior: <span className="font-mono tabular-nums">{formatCurrency(comparativoMensal.saiAnt)}</span>
                </dd>
              </div>
              <div className="text-right">
                <span className="block font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
                  {formatCurrency(comparativoMensal.saiAtual)}
                </span>
                <span className="font-mono text-xs text-ink/65 dark:text-slate-400">
                  {formatVariation(comparativoMensal.saiAtual, comparativoMensal.saiAnt)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <div>
                <dt className="font-semibold text-ink dark:text-slate-100">Saldo líquido do mês</dt>
                <dd className="text-xs text-ink/60 dark:text-slate-400">
                  Anterior: <span className="font-mono tabular-nums">{formatCurrency(comparativoMensal.saldoAnt)}</span>
                </dd>
              </div>
              <span className="font-mono text-base font-bold tabular-nums text-ink dark:text-slate-100">
                {formatCurrency(comparativoMensal.saldoAtual)}
              </span>
            </div>

            <div className="flex items-center justify-between pt-2.5">
              <div>
                <dt className="font-medium text-ink dark:text-slate-200">Ordens abertas no mês</dt>
                <dd className="text-xs text-ink/60 dark:text-slate-400">
                  {comparativoMensal.osEntreguesAtual} entregues · anterior {comparativoMensal.osAbertasAnt}
                </dd>
              </div>
              <span className="font-mono text-base font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                {comparativoMensal.osAbertasAtual}
              </span>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-steel bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-steel pb-3 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-ink dark:text-slate-100">
                Evolução financeira
              </h2>
              <p className="text-xs text-ink/65 dark:text-slate-400">
                Comparativo de entradas e saídas registradas no caixa
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-paper p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setModoGrafico('diario')
                  setHoveredIdx(null)
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  modoGrafico === 'diario'
                    ? 'bg-sky-600 text-white'
                    : 'text-ink/70 hover:text-ink dark:text-slate-300'
                }`}
              >
                Diária (14d)
              </button>
              <button
                type="button"
                onClick={() => {
                  setModoGrafico('mensal')
                  setHoveredIdx(null)
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  modoGrafico === 'mensal'
                    ? 'bg-sky-600 text-white'
                    : 'text-ink/70 hover:text-ink dark:text-slate-300'
                }`}
              >
                Mensal (6m)
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink/80 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" aria-hidden="true" />
                Entradas
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-ink/80 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-xs bg-red-500" aria-hidden="true" />
                Saídas
              </span>
            </div>
            {hoveredIdx !== null && serieGrafico[hoveredIdx] && (
              <span className="font-mono text-xs text-ink dark:text-slate-200">
                {serieGrafico[hoveredIdx].fullLabel}:{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  +{formatCurrency(serieGrafico[hoveredIdx].entradas)}
                </strong>{' '}
                /{' '}
                <strong className="text-red-500">
                  -{formatCurrency(serieGrafico[hoveredIdx].saidas)}
                </strong>
              </span>
            )}
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="h-56 w-full min-w-[460px]"
              role="img"
              aria-label="Gráfico de evolução de entradas e saídas"
            >
              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padT + plotH * (1 - ratio)
                return (
                  <line
                    key={ratio}
                    x1={padL}
                    x2={chartW - padR}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.12}
                    strokeDasharray="3 3"
                  />
                )
              })}
              <line
                x1={padL}
                x2={chartW - padR}
                y1={padT + plotH}
                y2={padT + plotH}
                stroke="currentColor"
                strokeOpacity={0.22}
              />

              {serieGrafico.map((ponto, idx) => {
                const cx = padL + stepW * idx + stepW / 2
                const hEnt = Math.max(
                  ponto.entradas > 0 ? 4 : 0,
                  (ponto.entradas / maxGrafico) * plotH
                )
                const hSai = Math.max(
                  ponto.saidas > 0 ? 4 : 0,
                  (ponto.saidas / maxGrafico) * plotH
                )
                const active = hoveredIdx === idx
                return (
                  <g
                    key={ponto.label}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={padL + stepW * idx}
                      y={padT}
                      width={stepW}
                      height={plotH}
                      fill={active ? 'currentColor' : 'transparent'}
                      fillOpacity={0.04}
                      rx={4}
                    />
                    <rect
                      x={cx - barW - 1.5}
                      y={padT + plotH - hEnt}
                      width={barW}
                      height={hEnt}
                      rx={3}
                      fill="#10B981"
                    />
                    <rect
                      x={cx + 1.5}
                      y={padT + plotH - hSai}
                      width={barW}
                      height={hSai}
                      rx={3}
                      fill="#EF4444"
                    />
                    <text
                      x={cx}
                      y={chartH - 8}
                      textAnchor="middle"
                      fontSize={10}
                      fill="currentColor"
                      opacity={active ? 1 : 0.65}
                    >
                      {ponto.label}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
        </section>
      </div>

      {/* Ordens filtradas + Alertas de estoque */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-xl border border-steel bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between border-b border-steel px-5 py-3.5 dark:border-slate-800">
            <h2 className="text-base font-semibold text-ink dark:text-slate-100">
              Ordens no período ({ordensFiltradas.length})
            </h2>
            <Link
              href="/os"
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
            >
              Ver todas
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {ordensFiltradas.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-ink/65 dark:text-slate-400">
              Nenhuma ordem de serviço encontrada para os filtros selecionados.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-steel text-xs text-ink/60 dark:border-slate-800 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">OS</th>
                    <th className="px-4 py-2.5 font-medium">Cliente</th>
                    <th className="px-4 py-2.5 font-medium">Prazo</th>
                    <th className="px-4 py-2.5 font-medium">Etapa</th>
                    <th className="px-5 py-2.5 font-medium text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                  {ordensFiltradas.slice(0, 8).map((os) => (
                    <tr key={os.id} className="transition hover:bg-paper/60 dark:hover:bg-slate-800/50">
                      <td className="px-5 py-2.5 font-mono tabular-nums">
                        <Link
                          href={`/os/${os.id}`}
                          className="font-semibold text-sky-600 hover:underline dark:text-sky-400"
                        >
                          #{os.numero}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-ink dark:text-slate-200">
                        {os.clientes?.nome ?? '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-ink/70 dark:text-slate-400">
                        {formatDate(os.prazo)}
                      </td>
                      <td className={`px-4 py-2.5 text-xs font-medium ${OS_STATUS_COLOR[os.status]}`}>
                        {OS_STATUS_LABEL[os.status]}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono tabular-nums font-medium text-ink dark:text-slate-200">
                        {formatCurrency(calcOsTotal(os))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-steel bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-steel pb-3 dark:border-slate-800">
            <h2 className="text-base font-semibold text-ink dark:text-slate-100">
              Alertas de estoque
            </h2>
            <Link
              href="/estoque"
              className="text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
            >
              Gerenciar estoque
            </Link>
          </div>
          {estoqueBaixo.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink/65 dark:text-slate-400">
              Todos os produtos estão acima do estoque mínimo.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-steel/60 text-sm dark:divide-slate-800">
              {estoqueBaixo.slice(0, 6).map((item) => (
                <li key={item.produto_id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="flex items-center gap-2 min-w-0 truncate text-ink dark:text-slate-200">
                    <AlertTriangle size={14} className="shrink-0 text-amber-500" aria-hidden="true" />
                    <span className="truncate">{item.nome}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs tabular-nums font-medium text-red-600 dark:text-red-400">
                    {Number(item.saldo)} / mín {Number(item.estoque_minimo)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
