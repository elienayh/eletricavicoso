import type { AppRole } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'
import { EstoqueClient } from './EstoqueClient'

export default async function EstoquePage() {
  const supabase = await supabaseServer()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [{ data: perfil }, { data: produtos }, { data: saldos }, { data: movimentos }, { data: perfis }] =
    await Promise.all([
      supabase.from('profiles').select('id, nome, email, role').eq('id', user!.id).single(),
      supabase.from('produtos').select('*').order('nome', { ascending: true }),
      supabase.from('estoque_saldo').select('produto_id, saldo'),
      supabase
        .from('estoque_movimentos')
        .select('id, produto_id, tipo, qtd, origem, motivo, em, usuario, produtos(nome, unidade)')
        .order('em', { ascending: false })
        .limit(40),
      supabase.from('profiles').select('id, nome, email'),
    ])

  const profileMap = new Map<string, { nome: string | null; email: string | null }>()
  for (const p of perfis ?? []) {
    profileMap.set(p.id, { nome: p.nome, email: p.email })
  }

  const saldoMap = new Map<string, number>()
  for (const s of saldos ?? []) {
    saldoMap.set(s.produto_id, Number(s.saldo))
  }

  const produtosComSaldo = (produtos ?? []).map((p) => ({
    ...p,
    saldo: saldoMap.get(p.id) ?? 0,
  }))

  const movimentosComPerfil = (movimentos ?? []).map((m) => ({
    ...m,
    profiles: m.usuario ? (profileMap.get(m.usuario) ?? null) : null,
  }))

  return (
    <EstoqueClient
      initialProdutos={produtosComSaldo}
      initialMovimentos={
        movimentosComPerfil as unknown as React.ComponentProps<typeof EstoqueClient>['initialMovimentos']
      }
      role={(perfil?.role as AppRole) ?? 'atendente'}
      currentUser={{
        nome: perfil?.nome ?? null,
        email: perfil?.email ?? user?.email ?? null,
      }}
    />
  )
}
