import { getWorkshopConfig } from '@/lib/config'
import type { AppRole, OsStatus } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'
import { OsListClient } from './OsListClient'

export default async function OsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; nova?: string; cliente?: string; destaque?: string }>
}) {
  const { status, nova, cliente, destaque } = await searchParams
  const supabase = await supabaseServer()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [
    { data: perfil },
    { data: ordens },
    { data: clientes },
    { data: equipamentos },
    { data: produtos },
    { data: saldos },
    { config },
  ] = await Promise.all([
    supabase.from('profiles').select('role').eq('id', user!.id).single(),
    supabase
      .from('ordens_servico')
      .select(
        'id, numero, cliente_id, equipamento_id, status, defeito_relatado, prazo, desconto_centavos, created_at, entregue_em, clientes(nome, telefone), equipamentos(tipo, marca, modelo), os_itens(qtd, preco_centavos)'
      )
      .order('numero', { ascending: false }),
    supabase
      .from('clientes')
      .select('*')
      .is('arquivado_em', null)
      .order('nome', { ascending: true }),
    supabase
      .from('equipamentos')
      .select('id, cliente_id, tipo, marca, modelo, serie_placa')
      .order('created_at', { ascending: false }),
    supabase
      .from('produtos')
      .select('id, sku, nome, unidade, preco_centavos, estoque_minimo')
      .eq('ativo', true)
      .order('nome', { ascending: true }),
    supabase.from('estoque_saldo').select('produto_id, saldo'),
    getWorkshopConfig(supabase),
  ])

  const saldoMap = new Map<string, number>()
  for (const s of saldos ?? []) {
    saldoMap.set(s.produto_id, Number(s.saldo))
  }

  const produtosComSaldo = (produtos ?? []).map((p) => ({
    id: p.id,
    sku: p.sku,
    nome: p.nome,
    unidade: p.unidade,
    preco_centavos: p.preco_centavos,
    estoque_minimo: Number(p.estoque_minimo),
    saldo: saldoMap.get(p.id) ?? 0,
  }))

  return (
    <OsListClient
      initialOrdens={(ordens ?? []) as unknown as React.ComponentProps<typeof OsListClient>['initialOrdens']}
      initialClientes={(clientes ?? []) as unknown as React.ComponentProps<typeof OsListClient>['initialClientes']}
      initialEquipamentos={equipamentos ?? []}
      initialProdutos={produtosComSaldo}
      role={(perfil?.role as AppRole) ?? 'atendente'}
      garantiaPadraoDias={config.garantia_padrao_dias}
      initialStatusFiltro={(status as OsStatus | undefined) ?? 'todas'}
      initialAbrirNova={nova === '1'}
      initialClienteId={cliente ?? ''}
      destaqueId={destaque ?? ''}
    />
  )
}
