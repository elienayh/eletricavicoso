'use client'

import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { MigrationNotice } from '@/components/MigrationNotice'
import {
  formatCurrency,
  OS_STATUS_LABEL,
  OS_STATUS_OPTIONS,
  PAYMENT_METHOD_LABEL,
  type AppRole,
  type OsStatus,
} from '@/lib/format'

interface OrdemRelatorio {
  id: string
  numero: number
  status: OsStatus
  desconto_centavos: number
  created_at: string
  entregue_em: string | null
}

interface ItemRelatorio {
  os_id: string
  tipo: string
  descricao: string
  qtd: number
  preco_centavos: number
}

interface SaldoRelatorio {
  produto_id: string
  nome: string
  estoque_minimo: number
  saldo: number
}

interface CaixaRelatorio {
  id: string
  tipo: 'entrada' | 'saida'
  forma_pagamento: string
  valor_centavos: number
  criado_em: string
}

export function RelatoriosClient({
  role,
  ordens,
  itens,
  saldos,
  caixaMovimentos,
  caixaDisponivel,
}: {
  role: AppRole
  ordens: OrdemRelatorio[]
  itens: ItemRelatorio[]
  saldos: SaldoRelatorio[]
  caixaMovimentos: CaixaRelatorio[]
  caixaDisponivel: boolean
}) {
  const isAdmin = role === 'admin'
  const [periodo, setPeriodo] = useState<'7d' | '30d' | '90d' | 'tudo'>('30d')

  const limite = useMemo(() => {
    if (periodo === 'tudo') return null
    const dias = periodo === '7d' ? 7 : periodo === '30d' ? 30 : 90
    return new Date(Date.now() - dias * 86400000)
  }, [periodo])

  const ordensFiltradas = useMemo(
    () => (limite ? ordens.filter((o) => new Date(o.created_at) >= limite) : ordens),
    [ordens, limite]
  )

  const osIdsFiltrados = useMemo(
    () => new Set(ordensFiltradas.map((o) => o.id)),
    [ordensFiltradas]
  )

  const itensFiltrados = useMemo(
    () => itens.filter((i) => osIdsFiltrados.has(i.os_id)),
    [itens, osIdsFiltrados]
  )

  const caixaFiltrado = useMemo(
    () =>
      limite
        ? caixaMovimentos.filter((m) => new Date(m.criado_em) >= limite)
        : caixaMovimentos,
    [caixaMovimentos, limite]
  )

  const osEntregues = ordensFiltradas.filter((o) => o.status === 'entregue')
  const faturamentoOs = ordensFiltradas
    .filter((o) => o.status !== 'cancelada')
    .reduce((acc, o) => {
      const bruto = itens
        .filter((i) => i.os_id === o.id)
        .reduce((s, i) => s + Math.round(Number(i.qtd) * i.preco_centavos), 0)
      return acc + Math.max(0, bruto - (o.desconto_centavos ?? 0))
    }, 0)

  const ticketMedio =
    ordensFiltradas.filter((o) => o.status !== 'cancelada').length > 0
      ? Math.round(
          faturamentoOs / ordensFiltradas.filter((o) => o.status !== 'cancelada').length
        )
      : 0

  const entradasCaixa = caixaFiltrado
    .filter((m) => m.tipo === 'entrada')
    .reduce((acc, m) => acc + m.valor_centavos, 0)
  const saidasCaixa = caixaFiltrado
    .filter((m) => m.tipo === 'saida')
    .reduce((acc, m) => acc + m.valor_centavos, 0)

  const topItens = useMemo(() => {
    const mapa = new Map<string, { descricao: string; tipo: string; qtd: number; total: number }>()
    for (const item of itensFiltrados) {
      const chave = `${item.tipo}:${item.descricao.toLowerCase()}`
      const atual = mapa.get(chave) ?? {
        descricao: item.descricao,
        tipo: item.tipo,
        qtd: 0,
        total: 0,
      }
      atual.qtd += Number(item.qtd)
      atual.total += Math.round(Number(item.qtd) * item.preco_centavos)
      mapa.set(chave, atual)
    }
    return [...mapa.values()]
      .sort((a, b) => (isAdmin ? b.total - a.total : b.qtd - a.qtd))
      .slice(0, 8)
  }, [itensFiltrados, isAdmin])

  const porFormaPagamento = useMemo(() => {
    const mapa = new Map<string, number>()
    for (const m of caixaFiltrado) {
      if (m.tipo !== 'entrada') continue
      mapa.set(m.forma_pagamento, (mapa.get(m.forma_pagamento) ?? 0) + m.valor_centavos)
    }
    return [...mapa.entries()].sort((a, b) => b[1] - a[1])
  }, [caixaFiltrado])

  const estoqueBaixo = saldos.filter((s) => s.saldo <= s.estoque_minimo)

  function exportarCsv() {
    const cabecalho = isAdmin
      ? ['Numero OS', 'Status', 'Criada em', 'Entregue em', 'Valor Total (R$)']
      : ['Numero OS', 'Status', 'Criada em', 'Entregue em']

    const linhas = [
      cabecalho,
      ...ordensFiltradas.map((o) => {
        const base = [
          String(o.numero),
          OS_STATUS_LABEL[o.status],
          o.created_at,
          o.entregue_em ?? '',
        ]
        if (!isAdmin) return base
        const bruto = itens
          .filter((i) => i.os_id === o.id)
          .reduce((s, i) => s + Math.round(Number(i.qtd) * i.preco_centavos), 0)
        const total = Math.max(0, bruto - (o.desconto_centavos ?? 0))
        return [...base, (total / 100).toFixed(2).replace('.', ',')]
      }),
    ]
    const csv = linhas
      .map((row) => row.map((v) => `"${v.replace(/"/g, '""')}"`).join(';'))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `relatorio-os-${periodo}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-slate-100">
            Relatórios
          </h1>
          <p className="mt-1 text-sm text-ink/70 dark:text-slate-400">
            {isAdmin
              ? 'Indicadores operacionais e financeiros consolidados diretamente dos registros no Supabase.'
              : 'Indicadores operacionais diretamente dos registros no Supabase.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-steel bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                ['7d', '7 dias'],
                ['30d', '30 dias'],
                ['90d', '90 dias'],
                ['tudo', 'Tudo'],
              ] as const
            ).map(([valor, label]) => (
              <button
                key={valor}
                type="button"
                onClick={() => setPeriodo(valor)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  periodo === valor
                    ? 'bg-petrol text-white'
                    : 'text-ink/70 hover:text-ink dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={exportarCsv}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-steel bg-white px-4 text-sm font-medium hover:border-petrol dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
          >
            <Download size={16} aria-hidden="true" />
            Exportar CSV
          </button>
        </div>
      </header>

      {isAdmin && !caixaDisponivel && <MigrationNotice tabela="caixa_movimentos" />}

      {!isAdmin && (
        <p className="rounded-lg border border-steel bg-white px-4 py-2.5 text-xs text-ink/70 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Valores financeiros consolidados e faturamento total são visíveis apenas para o perfil Administrador.
        </p>
      )}

      <section
        className={`grid grid-cols-1 gap-3.5 md:grid-cols-2 ${isAdmin ? 'lg:grid-cols-4' : ''}`}
      >
        <div className="rounded-xl border border-steel bg-white px-5 py-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-ink/65 dark:text-slate-400">OS abertas no período</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {ordensFiltradas.length}
          </p>
          <p className="mt-1 text-xs text-ink/60 dark:text-slate-400">
            {osEntregues.length} entregues
          </p>
        </div>

        {isAdmin ? (
          <>
            <div className="rounded-xl border border-steel bg-white px-5 py-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-ink/65 dark:text-slate-400">
                Volume orçado / OS
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {formatCurrency(faturamentoOs)}
              </p>
              <p className="mt-1 text-xs text-ink/60 dark:text-slate-400">
                Ticket médio:{' '}
                <span className="font-mono tabular-nums">{formatCurrency(ticketMedio)}</span>
              </p>
            </div>
            <div className="rounded-xl border border-steel bg-white px-5 py-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-ink/65 dark:text-slate-400">
                Receita no caixa
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatCurrency(entradasCaixa)}
              </p>
              <p className="mt-1 text-xs text-ink/60 dark:text-slate-400">
                Saídas: <span className="font-mono tabular-nums">{formatCurrency(saidasCaixa)}</span>
              </p>
            </div>
            <div className="rounded-xl border border-steel bg-white px-5 py-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-ink/65 dark:text-slate-400">
                Saldo líquido no caixa
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {formatCurrency(entradasCaixa - saidasCaixa)}
              </p>
              <p className="mt-1 text-xs text-ink/60 dark:text-slate-400">
                {estoqueBaixo.length} itens com estoque baixo
              </p>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-steel bg-white px-5 py-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-ink/65 dark:text-slate-400">
              Alertas de estoque
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
              {estoqueBaixo.length}
            </p>
            <p className="mt-1 text-xs text-ink/60 dark:text-slate-400">
              itens abaixo ou no estoque mínimo
            </p>
          </div>
        )}
      </section>

      <div className={`grid gap-6 ${isAdmin ? 'lg:grid-cols-2' : ''}`}>
        <section className="rounded-xl border border-steel bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold">Ordens por etapa</h2>
          <ul className="mt-3 divide-y divide-steel/60 text-sm dark:divide-slate-800">
            {OS_STATUS_OPTIONS.map((opt) => {
              const count = ordensFiltradas.filter((o) => o.status === opt.value).length
              return (
                <li key={opt.value} className="flex items-center justify-between py-2.5">
                  <span>{opt.label}</span>
                  <span className="font-mono font-medium tabular-nums">{count}</span>
                </li>
              )
            })}
          </ul>
        </section>

        {isAdmin && (
          <section className="rounded-xl border border-steel bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold">Entradas por forma de pagamento</h2>
            {porFormaPagamento.length === 0 ? (
              <p className="mt-4 text-sm text-ink/65 dark:text-slate-400">
                Nenhuma entrada registrada neste período.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-steel/60 text-sm dark:divide-slate-800">
                {porFormaPagamento.map(([forma, total]) => (
                  <li key={forma} className="flex items-center justify-between py-2.5">
                    <span>{PAYMENT_METHOD_LABEL[forma] ?? forma}</span>
                    <span className="font-mono font-medium tabular-nums">
                      {formatCurrency(total)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      <section className="overflow-hidden rounded-xl border border-steel bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-steel px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-base font-semibold">
            {isAdmin ? 'Serviços e peças mais faturados' : 'Serviços e peças mais utilizados'}
          </h2>
        </div>
        {topItens.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink/65 dark:text-slate-400">
            Nenhum item registrado nas ordens do período selecionado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-steel text-xs text-ink/60 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Descrição</th>
                  <th className="px-4 py-2.5 font-medium">Tipo</th>
                  <th className="px-4 py-2.5 text-right font-medium">Qtd total</th>
                  {isAdmin && <th className="px-5 py-2.5 text-right font-medium">Faturamento</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                {topItens.map((item) => (
                  <tr key={`${item.tipo}-${item.descricao}`}>
                    <td className="px-5 py-2.5 font-medium">{item.descricao}</td>
                    <td className="px-4 py-2.5 text-ink/70 dark:text-slate-400">
                      {item.tipo === 'peca' ? 'Peça' : 'Serviço'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{item.qtd}</td>
                    {isAdmin && (
                      <td className="px-5 py-2.5 text-right font-mono font-medium tabular-nums">
                        {formatCurrency(item.total)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
