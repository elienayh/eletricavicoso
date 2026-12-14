import { redirect } from 'next/navigation'
import { isMissingTableError, type AppRole } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'
import { RelatoriosClient } from './RelatoriosClient'

export default async function RelatoriosPage() {
  const supabase = await supabaseServer()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: perfil } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user!.id)
    .single()

  const role = (perfil?.role as AppRole) ?? 'atendente'
  if (role !== 'admin') {
    redirect('/painel')
  }
  const isAdmin = true

  const [{ data: ordens }, { data: itens }, { data: saldos }, caixaRes] = await Promise.all([
    supabase
      .from('ordens_servico')
      .select('id, numero, status, desconto_centavos, created_at, entregue_em'),
    supabase
      .from('os_itens')
      .select('os_id, tipo, descricao, qtd, preco_centavos'),
    supabase.from('estoque_saldo').select('produto_id, nome, estoque_minimo, saldo'),
    isAdmin
      ? supabase
          .from('caixa_movimentos')
          .select('id, tipo, forma_pagamento, valor_centavos, criado_em')
      : Promise.resolve({ data: [], error: null }),
  ])

  const caixaDisponivel = !isMissingTableError(caixaRes.error)

  return (
    <RelatoriosClient
      role={role}
      ordens={ordens ?? []}
      itens={itens ?? []}
      saldos={(saldos ?? []).map((s) => ({
        produto_id: s.produto_id,
        nome: s.nome,
        estoque_minimo: Number(s.estoque_minimo),
        saldo: Number(s.saldo),
      }))}
      caixaMovimentos={caixaDisponivel ? (caixaRes.data ?? []) : []}
      caixaDisponivel={caixaDisponivel}
    />
  )
}
