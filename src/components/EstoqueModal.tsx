'use client'

import { useEffect, useMemo, useState } from 'react'
import { Search, X, Plus, RefreshCw, AlertTriangle } from 'lucide-react'
import { formatCurrency } from '@/lib/format'
import { supabaseBrowser } from '@/lib/supabase/client'

export interface EstoqueModalProduto {
  id: string
  sku: string | null
  nome: string
  unidade: string
  preco_centavos: number
  estoque_minimo: number
  saldo: number
}

export function EstoqueModal({
  open,
  onClose,
  onSelectProduto,
  initialProdutos,
}: {
  open: boolean
  onClose: () => void
  onSelectProduto?: (produto: EstoqueModalProduto) => void
  initialProdutos?: EstoqueModalProduto[]
}) {
  const [produtos, setProdutos] = useState<EstoqueModalProduto[]>(initialProdutos ?? [])
  const [busca, setBusca] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function carregarEstoque() {
    setCarregando(true)
    setErro(null)
    const supabase = supabaseBrowser()
    const [{ data: prods, error: pErr }, { data: saldos, error: sErr }] = await Promise.all([
      supabase
        .from('produtos')
        .select('id, sku, nome, unidade, preco_centavos, estoque_minimo')
        .eq('ativo', true)
        .order('nome', { ascending: true }),
      supabase.from('estoque_saldo').select('produto_id, saldo'),
    ])

    setCarregando(false)
    if (pErr || sErr) {
      setErro(pErr?.message || sErr?.message || 'Erro ao consultar estoque.')
      return
    }

    const saldoMap = new Map<string, number>()
    for (const s of saldos ?? []) {
      saldoMap.set(s.produto_id, Number(s.saldo))
    }

    setProdutos(
      (prods ?? []).map((p) => ({
        id: p.id,
        sku: p.sku,
        nome: p.nome,
        unidade: p.unidade,
        preco_centavos: p.preco_centavos,
        estoque_minimo: Number(p.estoque_minimo),
        saldo: saldoMap.get(p.id) ?? 0,
      }))
    )
  }

  useEffect(() => {
    if (open) {
      carregarEstoque()
    }
  }, [open])

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return produtos
    return produtos.filter(
      (p) => p.nome.toLowerCase().includes(q) || Boolean(p.sku?.toLowerCase().includes(q))
    )
  }, [produtos, busca])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Consulta de Estoque"
    >
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl border border-steel bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between border-b border-steel px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold">Consulta rápida de estoque</h2>
            <p className="text-xs text-ink/65 dark:text-slate-400">
              Confira disponibilidade e preço sem perder os dados da OS atual.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={carregarEstoque}
              disabled={carregando}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-steel px-2.5 text-xs font-medium hover:border-petrol dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400"
            >
              <RefreshCw size={13} className={carregando ? 'animate-spin' : ''} aria-hidden="true" />
              Atualizar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-ink/60 hover:bg-paper hover:text-ink dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              aria-label="Fechar consulta de estoque"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="border-b border-steel px-5 py-3 dark:border-slate-800">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/50 dark:text-slate-400"
            />
            <input
              type="search"
              autoFocus
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Pesquisar peça por nome ou código SKU…"
              className="h-10 w-full rounded-lg border border-steel bg-white pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        {erro && (
          <p
            role="alert"
            className="mx-5 mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800 dark:bg-red-950/50 dark:text-red-200"
          >
            {erro}
          </p>
        )}

        <div className="flex-1 overflow-y-auto px-4 py-2 sm:px-5">
          {carregando && produtos.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink/60 dark:text-slate-400">
              Consultando estoque…
            </p>
          ) : filtrados.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink/65 dark:text-slate-400">
              Nenhuma peça encontrada para esta busca.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 border-b border-steel bg-white text-xs text-ink/60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  <tr>
                    <th className="hidden py-2.5 pr-3 font-medium sm:table-cell">SKU</th>
                    <th className="py-2.5 pr-3 font-medium">Peça / Material</th>
                    <th className="px-2 py-2.5 text-right font-medium sm:px-3">Saldo</th>
                    <th className="px-2 py-2.5 text-right font-medium sm:px-3">Preço</th>
                    {onSelectProduto && <th className="py-2.5 pl-2 text-right sm:pl-3" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-steel/60 dark:divide-slate-800">
                  {filtrados.map((p) => {
                    const semSaldo = p.saldo <= 0
                    const baixo = p.saldo <= p.estoque_minimo
                    return (
                      <tr key={p.id} className="hover:bg-paper/60 dark:hover:bg-slate-800/60">
                        <td className="hidden py-2.5 pr-3 font-mono text-xs text-ink/70 sm:table-cell dark:text-slate-400">
                          {p.sku ?? '—'}
                        </td>
                        <td className="py-2.5 pr-3 font-medium">
                          <span className="block">{p.nome}</span>
                          {p.sku && (
                            <span className="block font-mono text-[11px] font-normal text-ink/60 sm:hidden dark:text-slate-400">
                              SKU: {p.sku}
                            </span>
                          )}
                          {baixo && (
                            <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                              <AlertTriangle size={12} aria-hidden="true" />
                              {semSaldo ? 'Sem estoque' : 'Baixo'}
                            </span>
                          )}
                        </td>
                        <td
                          className={`px-2 py-2.5 text-right font-mono tabular-nums font-medium whitespace-nowrap sm:px-3 ${
                            semSaldo
                              ? 'text-red-700 dark:text-red-400'
                              : baixo
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-ink dark:text-slate-100'
                          }`}
                        >
                          {p.saldo} {p.unidade}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono tabular-nums whitespace-nowrap sm:px-3">
                          {formatCurrency(p.preco_centavos)}
                        </td>
                        {onSelectProduto && (
                          <td className="py-2.5 pl-2 text-right sm:pl-3">
                            <button
                              type="button"
                              onClick={() => onSelectProduto(p)}
                              className="inline-flex h-8 items-center gap-1 rounded-md bg-petrol px-2.5 text-xs font-medium text-white whitespace-nowrap hover:bg-petrol-dark"
                            >
                              <Plus size={13} aria-hidden="true" />
                              Adicionar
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
        </div>
      </div>
    </div>
  )
}
