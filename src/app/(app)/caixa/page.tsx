import Link from 'next/link'
import { ArrowLeft, BarChart3, Store } from 'lucide-react'
import { FrenteDeCaixaBalcao } from '@/components/FrenteDeCaixaBalcao'
import { loadFrenteDeCaixaData } from '@/lib/frente-caixa-data'
import { isMissingTableError, type AppRole } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'
import { CaixaClient } from './CaixaClient'

export default async function CaixaPage({
  searchParams,
}: {
  searchParams: Promise<{ visao?: string }>
}) {
  const { visao } = await searchParams
  const supabase = await supabaseServer()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: perfil } = await supabase
    .from('profiles')
    .select('nome, role')
    .eq('id', user!.id)
    .single()

  const role = (perfil?.role as AppRole) ?? 'atendente'
  const isAdmin = role === 'admin'

  // Somente admin pode alternar para o extrato gerencial com totais consolidados
  if (isAdmin && visao === 'extrato') {
    const [caixaRes, { data: ordens }] = await Promise.all([
      supabase
        .from('caixa_movimentos')
        .select('id, tipo, categoria, forma_pagamento, descricao, valor_centavos, os_id, criado_em, ordens_servico(numero)')
        .order('criado_em', { ascending: false })
        .limit(200),
      supabase
        .from('ordens_servico')
        .select('id, numero, status, desconto_centavos, clientes(nome), os_itens(qtd, preco_centavos)')
        .neq('status', 'cancelada')
        .order('numero', { ascending: false })
        .limit(60),
    ])

    const migrationMissing = isMissingTableError(caixaRes.error)

    return (
      <div className="space-y-4">
        <div className="flex justify-end">
          <Link
            href="/caixa"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-petrol bg-white px-3.5 text-xs font-medium text-petrol shadow-xs transition hover:bg-paper dark:border-sky-500 dark:bg-slate-900 dark:text-sky-400 dark:hover:bg-slate-800"
          >
            <Store size={14} aria-hidden="true" />
            Voltar ao Frente de Caixa (PDV)
          </Link>
        </div>
        <CaixaClient
          initialMovimentos={
            migrationMissing
              ? []
              : ((caixaRes.data ?? []) as unknown as React.ComponentProps<typeof CaixaClient>['initialMovimentos'])
          }
          ordens={(ordens ?? []) as unknown as React.ComponentProps<typeof CaixaClient>['ordens']}
          migrationMissing={migrationMissing}
          role={role}
        />
      </div>
    )
  }

  const dados = await loadFrenteDeCaixaData(supabase)

  return (
    <div className="space-y-4">
      {isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-2 max-w-[1400px]">
          <Link
            href="/painel"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel bg-white px-3 text-xs font-medium text-ink shadow-xs transition hover:border-petrol dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Dashboard gerencial
          </Link>
          <Link
            href="/caixa?visao=extrato"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel bg-white px-3.5 text-xs font-medium text-ink shadow-xs transition hover:border-petrol dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
          >
            <BarChart3 size={14} aria-hidden="true" />
            Extrato e totais do caixa
          </Link>
        </div>
      )}
      <FrenteDeCaixaBalcao
        operadorNome={perfil?.nome ?? null}
        operadorEmail={user?.email ?? null}
        role={role}
        initialOrdens={dados.ordens}
        initialClientes={dados.clientes}
        initialEquipamentos={dados.equipamentos}
        initialProdutos={dados.produtos}
        initialPagamentosPorOs={dados.pagamentosPorOs}
        caixaDisponivel={dados.caixaDisponivel}
        sessaoDisponivel={dados.sessaoDisponivel}
        initialSessao={dados.sessaoAtual}
        garantiaPadraoDias={dados.garantiaPadraoDias}
      />
    </div>
  )
}
