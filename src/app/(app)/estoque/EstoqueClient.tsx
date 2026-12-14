'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Plus, Search, ArrowUpDown, Pencil, AlertTriangle, X } from 'lucide-react'
import {
  formatCentsForInput,
  formatCurrency,
  formatDateTime,
  parseCurrencyToCents,
  type AppRole,
} from '@/lib/format'
import { supabaseBrowser } from '@/lib/supabase/client'

interface ProdutoItem {
  id: string
  sku: string | null
  nome: string
  unidade: string
  custo_centavos: number
  preco_centavos: number
  estoque_minimo: number
  ativo: boolean
  saldo: number
}

interface MovimentoItem {
  id: number
  produto_id: string
  tipo: 'entrada' | 'saida' | 'ajuste'
  qtd: number
  origem: string | null
  motivo: string | null
  em: string
  produtos: { nome: string; unidade: string } | null
  profiles: { nome: string | null; email: string | null } | null
}

export function EstoqueClient({
  initialProdutos,
  initialMovimentos,
  role,
  currentUser,
}: {
  initialProdutos: ProdutoItem[]
  initialMovimentos: MovimentoItem[]
  role: AppRole
  currentUser?: { nome: string | null; email: string | null }
}) {
  const router = useRouter()
  const podeEditarProduto = role === 'admin' || role === 'atendente'
  const podeMovimentar = podeEditarProduto || role === 'caixa'

  const [produtos, setProdutos] = useState<ProdutoItem[]>(initialProdutos)
  const [movimentos, setMovimentos] = useState<MovimentoItem[]>(initialMovimentos)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<'ativos' | 'baixo' | 'inativos'>('ativos')

  const [mostrarFormProd, setMostrarFormProd] = useState(false)
  const [editProdId, setEditProdId] = useState<string | null>(null)
  const [sku, setSku] = useState('')
  const [nome, setNome] = useState('')
  const [unidade, setUnidade] = useState('un')
  const [custo, setCusto] = useState('0,00')
  const [preco, setPreco] = useState('0,00')
  const [saldoProduto, setSaldoProduto] = useState('0')
  const [minimo, setMinimo] = useState('0')
  const [ativo, setAtivo] = useState(true)

  const [mostrarFormMov, setMostrarFormMov] = useState(false)
  const [movProdId, setMovProdId] = useState(initialProdutos[0]?.id ?? '')
  const [movTipo, setMovTipo] = useState<'entrada' | 'saida' | 'ajuste'>('entrada')
  const [movQtd, setMovQtd] = useState('1')
  const [movMotivo, setMovMotivo] = useState('')

  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const produtosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return produtos.filter((p) => {
      if (filtro === 'ativos' && !p.ativo) return false
      if (filtro === 'inativos' && p.ativo) return false
      if (filtro === 'baixo' && (!p.ativo || Number(p.saldo) > Number(p.estoque_minimo))) {
        return false
      }
      if (!q) return true
      return p.nome.toLowerCase().includes(q) || Boolean(p.sku?.toLowerCase().includes(q))
    })
  }, [produtos, busca, filtro])

  function abrirNovoProduto() {
    setEditProdId(null)
    setSku('')
    setNome('')
    setUnidade('un')
    setCusto('0,00')
    setPreco('0,00')
    setSaldoProduto('0')
    setMinimo('0')
    setAtivo(true)
    setErro(null)
    setMostrarFormProd(true)
  }

  function abrirEdicaoProduto(p: ProdutoItem) {
    setEditProdId(p.id)
    setSku(p.sku ?? '')
    setNome(p.nome)
    setUnidade(p.unidade)
    setCusto(formatCentsForInput(p.custo_centavos))
    setPreco(formatCentsForInput(p.preco_centavos))
    setSaldoProduto(String(Number(p.saldo)))
    setMinimo(String(p.estoque_minimo))
    setAtivo(p.ativo)
    setErro(null)
    setMostrarFormProd(true)
  }

  async function salvarProduto(e: React.FormEvent) {
    e.preventDefault()
    if (!nome.trim()) return

    const saldoDesejado = Number.parseFloat(saldoProduto.replace(',', '.'))
    if (!Number.isFinite(saldoDesejado) || saldoDesejado < 0) {
      setErro('Informe uma quantidade disponível válida (maior ou igual a zero).')
      return
    }

    setSalvando(true)
    setErro(null)

    const payload = {
      sku: sku.trim() || null,
      nome: nome.trim(),
      unidade: unidade.trim() || 'un',
      custo_centavos: parseCurrencyToCents(custo),
      preco_centavos: parseCurrencyToCents(preco),
      estoque_minimo: Math.max(0, Number.parseFloat(minimo.replace(',', '.')) || 0),
      ativo,
    }

    const supabase = supabaseBrowser()

    if (editProdId) {
      const produtoAtual = produtos.find((p) => p.id === editProdId)
      const saldoAnterior = Number(produtoAtual?.saldo ?? 0)
      const delta = Number((saldoDesejado - saldoAnterior).toFixed(4))

      const { data, error } = await supabase
        .from('produtos')
        .update(payload)
        .eq('id', editProdId)
        .select('*')
        .single()
      if (error) {
        setSalvando(false)
        setErro(error.message)
        return
      }

      if (Math.abs(delta) > 0.0001) {
        const { data: movData, error: movErr } = await supabase
          .from('estoque_movimentos')
          .insert({
            produto_id: editProdId,
            tipo: 'ajuste',
            qtd: delta,
            origem: 'manual',
            motivo: 'Ajuste de saldo na edição do produto',
          })
          .select('id, produto_id, tipo, qtd, origem, motivo, em, produtos(nome, unidade)')
          .single()

        if (movErr) {
          setSalvando(false)
          setErro(`Produto atualizado, mas falhou ao ajustar saldo: ${movErr.message}`)
          setProdutos((prev) =>
            prev.map((p) => (p.id === editProdId ? { ...data, saldo: p.saldo } : p))
          )
          return
        }

        if (movData) {
          setMovimentos((prev) => [
            {
              ...(movData as unknown as Omit<MovimentoItem, 'profiles'>),
              profiles: currentUser ?? null,
            },
            ...prev,
          ])
        }
      }

      setSalvando(false)
      setProdutos((prev) =>
        prev.map((p) => (p.id === editProdId ? { ...data, saldo: saldoDesejado } : p))
      )
      setMostrarFormProd(false)
    } else {
      const { data, error } = await supabase
        .from('produtos')
        .insert(payload)
        .select('*')
        .single()
      if (error) {
        setSalvando(false)
        setErro(error.message)
        return
      }

      let saldoFinal = 0
      if (saldoDesejado > 0) {
        const { data: movData, error: movErr } = await supabase
          .from('estoque_movimentos')
          .insert({
            produto_id: data.id,
            tipo: 'entrada',
            qtd: saldoDesejado,
            origem: 'manual',
            motivo: 'Saldo inicial no cadastro',
          })
          .select('id, produto_id, tipo, qtd, origem, motivo, em, produtos(nome, unidade)')
          .single()

        if (movErr) {
          setErro(`Produto cadastrado, mas falhou ao lançar saldo inicial: ${movErr.message}`)
        } else {
          saldoFinal = saldoDesejado
          if (movData) {
            setMovimentos((prev) => [
              {
                ...(movData as unknown as Omit<MovimentoItem, 'profiles'>),
                profiles: currentUser ?? null,
              },
              ...prev,
            ])
          }
        }
      }

      setSalvando(false)
      const novo = { ...data, saldo: saldoFinal }
      setProdutos((prev) => [...prev, novo].sort((a, b) => a.nome.localeCompare(b.nome)))
      if (!movProdId) setMovProdId(data.id)
      setMostrarFormProd(false)
    }

    router.refresh()
  }

  async function registrarMovimento(e: React.FormEvent) {
    e.preventDefault()
    const qtdNum = Number.parseFloat(movQtd.replace(',', '.'))
    if (!movProdId || !Number.isFinite(qtdNum) || qtdNum === 0) {
      setErro('Informe o produto e uma quantidade diferente de zero.')
      return
    }
    if (movTipo !== 'ajuste' && qtdNum < 0) {
      setErro('Para entrada ou saída informe quantidade positiva.')
      return
    }

    setSalvando(true)
    setErro(null)

    const { data, error } = await supabaseBrowser()
      .from('estoque_movimentos')
      .insert({
        produto_id: movProdId,
        tipo: movTipo,
        qtd: qtdNum,
        origem: 'manual',
        motivo: movMotivo.trim() || null,
      })
      .select('id, produto_id, tipo, qtd, origem, motivo, em, produtos(nome, unidade)')
      .single()

    setSalvando(false)
    if (error) {
      setErro(error.message)
      return
    }

    const delta = movTipo === 'saida' ? -qtdNum : qtdNum
    setProdutos((prev) =>
      prev.map((p) => (p.id === movProdId ? { ...p, saldo: Number(p.saldo) + delta } : p))
    )
    setMovimentos((prev) => [
      {
        ...(data as unknown as Omit<MovimentoItem, 'profiles'>),
        profiles: currentUser ?? null,
      },
      ...prev,
    ])
    setMovQtd('1')
    setMovMotivo('')
    setMostrarFormMov(false)
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-slate-100">
            Estoque de peças e materiais
          </h1>
          <p className="mt-1 text-sm text-ink/70 dark:text-slate-400">
            Saldos calculados em tempo real pelas movimentações.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {podeMovimentar && produtos.length > 0 && (
            <button
              type="button"
              onClick={() => setMostrarFormMov((v) => !v)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-steel bg-white px-4 text-sm font-medium whitespace-nowrap hover:border-petrol dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
            >
              <ArrowUpDown size={16} aria-hidden="true" />
              Movimentar estoque
            </button>
          )}
          {podeEditarProduto && (
            <button
              type="button"
              onClick={abrirNovoProduto}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-petrol px-4 text-sm font-medium text-white whitespace-nowrap hover:bg-petrol-dark"
            >
              <Plus size={16} aria-hidden="true" />
              Novo produto
            </button>
          )}
        </div>
      </header>

      {erro && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
        >
          {erro}
        </p>
      )}

      {mostrarFormProd && podeEditarProduto && (
        <form
          onSubmit={salvarProduto}
          className="space-y-4 rounded-xl border border-steel bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              {editProdId ? 'Editar produto' : 'Novo produto'}
            </h2>
            <button
              type="button"
              onClick={() => setMostrarFormProd(false)}
              className="rounded p-1.5 text-ink/60 hover:bg-paper dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Fechar"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-sm">
              <span className="font-medium">SKU / Código</span>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="font-medium">Nome da peça / material *</span>
              <input
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Unidade</span>
              <input
                type="text"
                required
                value={unidade}
                onChange={(e) => setUnidade(e.target.value)}
                placeholder="un, m, kg, cx"
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Custo (R$)</span>
              <input
                type="text"
                value={custo}
                onChange={(e) => setCusto(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Preço venda (R$)</span>
              <input
                type="text"
                value={preco}
                onChange={(e) => setPreco(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">
                {editProdId ? 'Quantidade disponível (Saldo)' : 'Estoque inicial (Saldo)'}
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={saldoProduto}
                onChange={(e) => setSaldoProduto(e.target.value)}
                placeholder="0"
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Estoque mínimo</span>
              <input
                type="text"
                inputMode="decimal"
                value={minimo}
                onChange={(e) => setMinimo(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm sm:col-span-2 lg:col-span-2">
              <input
                type="checkbox"
                checked={ativo}
                onChange={(e) => setAtivo(e.target.checked)}
                className="h-4 w-4 accent-petrol"
              />
              <span>Produto ativo</span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMostrarFormProd(false)}
              className="h-10 rounded-lg border border-steel px-4 text-sm font-medium dark:border-slate-700 dark:text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="h-10 rounded-lg bg-petrol px-4 text-sm font-medium text-white hover:bg-petrol-dark"
            >
              {salvando ? 'Salvando…' : 'Salvar produto'}
            </button>
          </div>
        </form>
      )}

      {mostrarFormMov && podeMovimentar && (
        <form
          onSubmit={registrarMovimento}
          className="space-y-4 rounded-xl border border-steel bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Registrar movimentação de estoque</h2>
            <button
              type="button"
              onClick={() => setMostrarFormMov(false)}
              className="rounded p-1.5 text-ink/60 hover:bg-paper dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Fechar"
            >
              <X size={18} />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-sm sm:col-span-2">
              <span className="font-medium">Produto *</span>
              <select
                required
                value={movProdId}
                onChange={(e) => setMovProdId(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {produtos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} (Atual: {p.saldo} {p.unidade})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium">Tipo *</span>
              <select
                value={movTipo}
                onChange={(e) => setMovTipo(e.target.value as 'entrada' | 'saida' | 'ajuste')}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="entrada">Entrada (compra)</option>
                <option value="saida">Saída</option>
                <option value="ajuste">Ajuste (+/-)</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium">Quantidade *</span>
              <input
                type="text"
                required
                value={movQtd}
                onChange={(e) => setMovQtd(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-medium">Motivo / Nota fiscal</span>
            <input
              type="text"
              value={movMotivo}
              onChange={(e) => setMovMotivo(e.target.value)}
              placeholder="Ex: Compra NF 1234, inventário…"
              className="mt-1 h-10 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMostrarFormMov(false)}
              className="h-10 rounded-lg border border-steel px-4 text-sm font-medium dark:border-slate-700 dark:text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="h-10 rounded-lg bg-petrol px-4 text-sm font-medium text-white hover:bg-petrol-dark"
            >
              Confirmar movimentação
            </button>
          </div>
        </form>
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
            placeholder="Buscar por nome ou SKU…"
            className="h-10 w-full rounded-lg border border-steel bg-white pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-steel bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              ['ativos', 'Ativos'],
              ['baixo', 'Estoque baixo'],
              ['inativos', 'Inativos'],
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

      <section className="overflow-hidden rounded-xl border border-steel bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {produtosFiltrados.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-ink/70 dark:text-slate-400">Nenhum produto encontrado.</p>
            {podeEditarProduto && (
              <button
                type="button"
                onClick={abrirNovoProduto}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel px-3.5 text-sm font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
              >
                Cadastrar primeiro produto
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-steel text-xs text-ink/60 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Produto</th>
                  <th className="px-4 py-3 text-right font-medium">Custo</th>
                  <th className="px-4 py-3 text-right font-medium">Venda</th>
                  <th className="px-4 py-3 text-right font-medium">Saldo</th>
                  <th className="px-4 py-3 text-right font-medium">Mínimo</th>
                  {podeEditarProduto && <th className="px-5 py-3 text-right font-medium">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                {produtosFiltrados.map((p) => {
                  const baixo = Number(p.saldo) <= Number(p.estoque_minimo)
                  return (
                    <tr
                      key={p.id}
                      className="transition hover:bg-paper/60 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-5 py-3 font-mono text-xs text-ink/70 dark:text-slate-400">
                        {p.sku ?? '—'}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <span>{p.nome}</span>
                        {baixo && p.ativo && (
                          <span className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                            <AlertTriangle size={12} aria-hidden="true" />
                            Estoque baixo
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink/75 dark:text-slate-300">
                        {formatCurrency(p.custo_centavos)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">
                        {formatCurrency(p.preco_centavos)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                          baixo
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-ink dark:text-slate-100'
                        }`}
                      >
                        {Number(p.saldo)} {p.unidade}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink/70 dark:text-slate-400">
                        {Number(p.estoque_minimo)} {p.unidade}
                      </td>
                      {podeEditarProduto && (
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => abrirEdicaoProduto(p)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-petrol hover:bg-paper dark:text-sky-400 dark:hover:bg-slate-800"
                          >
                            <Pencil size={13} aria-hidden="true" />
                            Editar
                          </button>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-steel bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-steel px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-base font-semibold">Últimas movimentações</h2>
        </div>
        {movimentos.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink/65 dark:text-slate-400">
            Nenhuma movimentação registrada ainda.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-steel text-xs text-ink/60 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Data</th>
                  <th className="px-4 py-2.5 font-medium">Produto</th>
                  <th className="px-4 py-2.5 font-medium">Tipo</th>
                  <th className="px-4 py-2.5 text-right font-medium">Qtd</th>
                  <th className="px-4 py-2.5 font-medium">Motivo / Origem</th>
                  <th className="px-5 py-2.5 font-medium">Responsável</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                {movimentos.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-2.5 font-mono text-xs tabular-nums text-ink/70 dark:text-slate-400">
                      {formatDateTime(m.em)}
                    </td>
                    <td className="px-4 py-2.5 font-medium">{m.produtos?.nome ?? '—'}</td>
                    <td className="px-4 py-2.5 capitalize">{m.tipo}</td>
                    {(() => {
                      const signed = m.tipo === 'saida' ? -Math.abs(Number(m.qtd)) : Number(m.qtd)
                      const negativo = signed < 0
                      return (
                        <td
                          className={`px-4 py-2.5 text-right font-mono font-medium tabular-nums ${
                            negativo
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {signed > 0 ? `+${signed}` : signed} {m.produtos?.unidade ?? ''}
                        </td>
                      )
                    })()}
                    <td className="px-4 py-2.5 text-ink/75 dark:text-slate-300">
                      {m.motivo || (m.origem === 'os' ? 'Baixa automática de OS' : '—')}
                    </td>
                    <td className="px-5 py-2.5 text-xs text-ink/65 dark:text-slate-400">
                      {m.profiles?.nome || m.profiles?.email || '—'}
                    </td>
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
