import { notFound } from 'next/navigation'
import { getWorkshopConfig } from '@/lib/config'
import { isMissingTableError, type AppRole } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'
import { OsDetailClient } from './OsDetailClient'

export default async function OsDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await supabaseServer()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [
    { data: perfil },
    { data: os },
    { data: itens },
    { data: historico },
    { data: perfis },
    { data: produtos },
    { data: saldos },
    { data: clientes },
    { data: equipamentos },
    caixaRes,
    { config },
  ] = await Promise.all([
    supabase.from('profiles').select('role').eq('id', user!.id).single(),
    supabase
      .from('ordens_servico')
      .select('*, clientes(*), equipamentos(*)')
      .eq('id', id)
      .single(),
    supabase
      .from('os_itens')
      .select('*, produtos(nome, sku, unidade)')
      .eq('os_id', id)
      .order('id', { ascending: true }),
    supabase
      .from('os_historico')
      .select('id, de, para, em, usuario')
      .eq('os_id', id)
      .order('em', { ascending: false }),
    supabase.from('profiles').select('id, nome, email'),
    supabase
      .from('produtos')
      .select('id, sku, nome, unidade, preco_centavos, estoque_minimo, ativo')
      .eq('ativo', true)
      .order('nome', { ascending: true }),
    supabase.from('estoque_saldo').select('produto_id, saldo'),
    supabase
      .from('clientes')
      .select('id, nome, documento, telefone, email, cep, endereco, cidade, estado')
      .is('arquivado_em', null)
      .order('nome', { ascending: true }),
    supabase
      .from('equipamentos')
      .select('id, cliente_id, tipo, marca, modelo, serie_placa')
      .order('tipo', { ascending: true }),
    supabase
      .from('caixa_movimentos')
      .select('id, tipo, forma_pagamento, valor_centavos, criado_em, descricao')
      .eq('os_id', id)
      .order('criado_em', { ascending: false }),
    getWorkshopConfig(supabase),
  ])

  if (!os) notFound()

  const profileMap = new Map<string, { nome: string | null; email: string | null }>()
  for (const p of perfis ?? []) {
    profileMap.set(p.id, { nome: p.nome, email: p.email })
  }

  const historicoComPerfil = (historico ?? []).map((h) => ({
    ...h,
    profiles: h.usuario ? (profileMap.get(h.usuario) ?? null) : null,
  }))

  const saldoMap = new Map<string, number>()
  for (const s of saldos ?? []) {
    saldoMap.set(s.produto_id, Number(s.saldo))
  }

  const produtosComSaldo = (produtos ?? []).map((p) => ({
    ...p,
    estoque_minimo: Number(p.estoque_minimo),
    saldo: saldoMap.get(p.id) ?? 0,
  }))

  const caixaDisponivel = !isMissingTableError(caixaRes.error)

  return (
    <OsDetailClient
      initialOs={os}
      initialItens={itens ?? []}
      initialHistorico={
        historicoComPerfil as unknown as React.ComponentProps<
          typeof OsDetailClient
        >['initialHistorico']
      }
      produtos={produtosComSaldo}
      clientes={clientes ?? []}
      equipamentos={equipamentos ?? []}
      initialPagamentos={caixaDisponivel ? (caixaRes.data ?? []) : []}
      caixaDisponivel={caixaDisponivel}
      role={(perfil?.role as AppRole) ?? 'atendente'}
      config={config}
    />
  )
}
