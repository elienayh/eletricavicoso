'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { MigrationNotice } from '@/components/MigrationNotice'
import {
  formatCentsForInput,
  formatCurrency,
  formatDateTime,
  PAYMENT_METHOD_LABEL,
  PAYMENT_METHODS,
  parseCurrencyToCents,
  type AppRole,
} from '@/lib/format'
import { supabaseBrowser } from '@/lib/supabase/client'

interface CaixaMovimento {
  id: string
  tipo: 'entrada' | 'saida'
  categoria: string
  forma_pagamento: string
  descricao: string
  valor_centavos: number
  os_id: string | null
  criado_em: string
  ordens_servico?: { numero: number } | null
}

interface OsOption {
  id: string
  numero: number
  status: string
  desconto_centavos: number
  clientes: { nome: string } | null
  os_itens: { qtd: number; preco_centavos: number }[]
}

const CATEGORIAS = [
  { value: 'os', label: 'Ordem de serviço' },
  { value: 'venda', label: 'Venda avulsa' },
  { value: 'despesa', label: 'Despesa / Compra' },
  { value: 'suprimento', label: 'Suprimento de caixa' },
  { value: 'sangria', label: 'Sangria / Retirada' },
  { value: 'outros', label: 'Outros' },
]

export function CaixaClient({
  initialMovimentos,
  ordens,
  migrationMissing,
  role,
}: {
  initialMovimentos: CaixaMovimento[]
  ordens: OsOption[]
  migrationMissing: boolean
  role: AppRole
}) {
  const router = useRouter()
  const isAdmin = role === 'admin'
  const podeLancar = role === 'admin' || role === 'atendente' || role === 'caixa'
  const podeExcluir = role === 'admin'

  const [movimentos, setMovimentos] = useState<CaixaMovimento[]>(initialMovimentos)
  const [periodo, setPeriodo] = useState<'hoje' | '7d' | '30d' | 'tudo'>('30d')
  const [tipoFiltro, setTipoFiltro] = useState<'todos' | 'entrada' | 'saida'>('todos')

  const [mostrarForm, setMostrarForm] = useState(false)
  const [tipo, setTipo] = useState<'entrada' | 'saida'>('entrada')
  const [categoria, setCategoria] = useState('os')
  const [forma, setForma] = useState('pix')
  const [osId, setOsId] = useState('')
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('0,00')

  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const filtrados = useMemo(() => {
    const agora = new Date()
    let limite: Date | null = null
    if (periodo === 'hoje') {
      limite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())
    } else if (periodo === '7d') {
      limite = new Date(agora.getTime() - 7 * 86400000)
    } else if (periodo === '30d') {
      limite = new Date(agora.getTime() - 30 * 86400000)
    }

    return movimentos.filter((m) => {
      if (tipoFiltro !== 'todos' && m.tipo !== tipoFiltro) return false
      if (limite && new Date(m.criado_em) < limite) return false
      return true
    })
  }, [movimentos, periodo, tipoFiltro])

  const totalEntradas = filtrados
    .filter((m) => m.tipo === 'entrada')
    .reduce((acc, m) => acc + m.valor_centavos, 0)
  const totalSaidas = filtrados
    .filter((m) => m.tipo === 'saida')
    .reduce((acc, m) => acc + m.valor_centavos, 0)
  const saldoLiquido = totalEntradas - totalSaidas

  function selecionarOs(id: string) {
    setOsId(id)
    const os = ordens.find((o) => o.id === id)
    if (os) {
      const bruto = (os.os_itens ?? []).reduce(
        (acc, it) => acc + Math.round(Number(it.qtd) * it.preco_centavos),
        0
      )
      const total = Math.max(0, bruto - (os.desconto_centavos ?? 0))
      setDescricao(`Recebimento OS #${os.numero} — ${os.clientes?.nome ?? ''}`.trim())
      if (total > 0) setValor(formatCentsForInput(total))
    }
  }

  async function lancar(e: React.FormEvent) {
    e.preventDefault()
    const valorCentavos = parseCurrencyToCents(valor)
    if (!descricao.trim() || valorCentavos <= 0) {
      setErro('Informe descrição e valor maior que zero.')
      return
    }

    setSalvando(true)
    setErro(null)

    const { data, error } = await supabaseBrowser()
      .from('caixa_movimentos')
      .insert({
        tipo,
        categoria,
        forma_pagamento: forma,
        descricao: descricao.trim(),
        valor_centavos: valorCentavos,
        os_id: osId || null,
      })
      .select('id, tipo, categoria, forma_pagamento, descricao, valor_centavos, os_id, criado_em, ordens_servico(numero)')
      .single()

    setSalvando(false)
    if (error) {
      setErro(error.message)
      return
    }

    setMovimentos((prev) => [data as unknown as CaixaMovimento, ...prev])
    setOsId('')
    setDescricao('')
    setValor('0,00')
    setMostrarForm(false)
    router.refresh()
  }

  async function excluir(id: string) {
    setSalvando(true)
    setErro(null)
    const { error } = await supabaseBrowser().from('caixa_movimentos').delete().eq('id', id)
    setSalvando(false)
    if (error) {
      setErro(error.message)
      return
    }
    setMovimentos((prev) => prev.filter((m) => m.id !== id))
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-slate-100">
            Caixa e movimentações
          </h1>
          <p className="mt-1 text-sm text-ink/70 dark:text-slate-400">
            Entradas de ordens de serviço, vendas e despesas da oficina.
          </p>
        </div>
        {podeLancar && !migrationMissing && (
          <button
            type="button"
            onClick={() => setMostrarForm((v) => !v)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-petrol px-4 text-sm font-medium text-white whitespace-nowrap hover:bg-petrol-dark"
          >
            <Plus size={16} aria-hidden="true" />
            Novo lançamento
          </button>
        )}
      </header>

      {migrationMissing && <MigrationNotice tabela="caixa_movimentos" />}

      {erro && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
        >
          {erro}
        </p>
      )}

      {isAdmin && (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <div className="rounded-xl bg-emerald-500 px-5 py-4 text-white shadow-sm">
            <p className="text-xs font-medium text-white/85">Entradas no período</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              {formatCurrency(totalEntradas)}
            </p>
          </div>
          <div className="rounded-xl bg-red-500 px-5 py-4 text-white shadow-sm">
            <p className="text-xs font-medium text-white/85">Saídas no período</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              {formatCurrency(totalSaidas)}
            </p>
          </div>
          <div className="rounded-xl bg-sky-600 px-5 py-4 text-white shadow-sm">
            <p className="text-xs font-medium text-white/85">Saldo líquido</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              {formatCurrency(saldoLiquido)}
            </p>
          </div>
        </div>
      )}

      {mostrarForm && podeLancar && !migrationMissing && (
        <form
          onSubmit={lancar}
          className="space-y-4 rounded-xl border border-steel bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Novo lançamento no caixa</h2>
            <button
              type="button"
              onClick={() => setMostrarForm(false)}
              className="rounded p-1.5 text-ink/60 hover:bg-paper dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Fechar"
            >
              <X size={18} />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-sm">
              <span className="font-medium">Tipo *</span>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as 'entrada' | 'saida')}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="entrada">Entrada</option>
                <option value="saida">Saída</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium">Categoria</span>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {CATEGORIAS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium">Forma de pagamento</span>
              <select
                value={forma}
                onChange={(e) => setForma(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium">Valor (R$) *</span>
              <input
                type="text"
                required
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {tipo === 'entrada' && (
              <label className="block text-sm">
                <span className="font-medium">Vincular a uma OS (opcional)</span>
                <select
                  value={osId}
                  onChange={(e) => selecionarOs(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Sem vínculo com OS</option>
                  {ordens.map((os) => (
                    <option key={os.id} value={os.id}>
                      OS #{os.numero} — {os.clientes?.nome ?? 'Cliente'}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className={`block text-sm ${tipo === 'saida' ? 'sm:col-span-2' : ''}`}>
              <span className="font-medium">Descrição *</span>
              <input
                type="text"
                required
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Ex: Recebimento OS #12, compra de rolamentos…"
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMostrarForm(false)}
              className="h-10 rounded-lg border border-steel px-4 text-sm font-medium dark:border-slate-700 dark:text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="h-10 rounded-lg bg-petrol px-4 text-sm font-medium text-white hover:bg-petrol-dark"
            >
              {salvando ? 'Registrando…' : 'Registrar lançamento'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-steel bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              ['hoje', 'Hoje'],
              ['7d', '7 dias'],
              ['30d', '30 dias'],
              ['tudo', 'Todo período'],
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
        <div className="flex items-center gap-1 rounded-lg border border-steel bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              ['todos', 'Todos'],
              ['entrada', 'Entradas'],
              ['saida', 'Saídas'],
            ] as const
          ).map(([valor, label]) => (
            <button
              key={valor}
              type="button"
              onClick={() => setTipoFiltro(valor)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                tipoFiltro === valor
                  ? 'bg-petrol text-white'
                  : 'text-ink/70 hover:text-ink dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border border-steel bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {filtrados.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-ink/70 dark:text-slate-400">
              Nenhuma movimentação financeira no período selecionado.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-steel text-xs text-ink/60 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Data</th>
                  <th className="px-4 py-3 font-medium">Descrição</th>
                  <th className="px-4 py-3 font-medium">Forma</th>
                  <th className="px-4 py-3 font-medium">OS</th>
                  <th className="px-4 py-3 text-right font-medium">Valor</th>
                  {podeExcluir && <th className="px-5 py-3 text-right font-medium" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                {filtrados.map((m) => (
                  <tr
                    key={m.id}
                    className="transition hover:bg-paper/60 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-5 py-3 font-mono text-xs tabular-nums text-ink/70 dark:text-slate-400">
                      {formatDateTime(m.criado_em)}
                    </td>
                    <td className="px-4 py-3 font-medium">{m.descricao}</td>
                    <td className="px-4 py-3 text-ink/75 dark:text-slate-300">
                      {PAYMENT_METHOD_LABEL[m.forma_pagamento] ?? m.forma_pagamento}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      {m.os_id && m.ordens_servico?.numero ? (
                        <Link
                          href={`/os/${m.os_id}`}
                          className="text-petrol hover:underline dark:text-sky-400"
                        >
                          #{m.ordens_servico.numero}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                        m.tipo === 'entrada'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {m.tipo === 'entrada' ? '+' : '-'}
                      {formatCurrency(m.valor_centavos)}
                    </td>
                    {podeExcluir && (
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => excluir(m.id)}
                          className="rounded p-1.5 text-ink/50 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          aria-label={`Excluir lançamento ${m.descricao}`}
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
        )}
      </section>
    </div>
  )
}
