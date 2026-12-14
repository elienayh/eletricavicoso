import type { SupabaseClient } from '@supabase/supabase-js'
import type { ClienteRecord } from '@/components/ClienteQuickForm'
import type { EstoqueModalProduto } from '@/components/EstoqueModal'
import { getWorkshopConfig } from '@/lib/config'
import { isMissingTableError, type OsStatus } from '@/lib/format'

export interface BalcaoOsRow {
  id: string
  numero: number
  cliente_id: string
  equipamento_id: string | null
  status: OsStatus
  defeito_relatado: string | null
  forma_pagamento?: string | null
  checklist_entrada?: Record<string, unknown> | null
  desconto_centavos: number
  prazo: string | null
  created_at: string
  entregue_em: string | null
  clientes: { id: string; nome: string; documento: string | null; telefone: string | null } | null
  equipamentos: { id: string; tipo: string; marca: string | null; modelo: string | null } | null
  os_itens: { qtd: number; preco_centavos: number }[]
}

export interface BalcaoEquipamento {
  id: string
  cliente_id: string
  tipo: string
  marca: string | null
  modelo: string | null
  serie_placa: string | null
}

export interface BalcaoPagamentoOs {
  os_id: string
  valor_centavos: number
}

export interface CaixaSessao {
  id: string
  status: 'aberto' | 'fechado'
  aberto_em: string
  fechado_em: string | null
}

export async function loadFrenteDeCaixaData(supabase: SupabaseClient) {
  const [
    osRes,
    clientesRes,
    equipamentosRes,
    produtosRes,
    saldosRes,
    caixaPagamentosRes,
    sessaoRes,
    { config },
  ] = await Promise.all([
    supabase
      .from('ordens_servico')
      .select(
        '*, clientes(id, nome, documento, telefone), equipamentos(id, tipo, marca, modelo), os_itens(qtd, preco_centavos)'
      )
      .neq('status', 'cancelada')
      .order('numero', { ascending: false })
      .limit(120),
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
    supabase
      .from('caixa_movimentos')
      .select('os_id, valor_centavos')
      .eq('tipo', 'entrada')
      .not('os_id', 'is', null),
    supabase
      .from('caixa_sessoes')
      .select('id, status, aberto_em, fechado_em')
      .order('aberto_em', { ascending: false })
      .limit(1),
    getWorkshopConfig(supabase),
  ])

  const saldoMap = new Map<string, number>()
  for (const s of saldosRes.data ?? []) {
    saldoMap.set(s.produto_id, Number(s.saldo))
  }

  const produtos: EstoqueModalProduto[] = (produtosRes.data ?? []).map((p) => ({
    id: p.id,
    sku: p.sku,
    nome: p.nome,
    unidade: p.unidade,
    preco_centavos: p.preco_centavos,
    estoque_minimo: Number(p.estoque_minimo),
    saldo: saldoMap.get(p.id) ?? 0,
  }))

  const caixaDisponivel = !isMissingTableError(caixaPagamentosRes.error)
  const sessaoDisponivel = !isMissingTableError(sessaoRes.error)

  const pagamentosPorOs: Record<string, number> = {}
  if (caixaDisponivel) {
    for (const row of (caixaPagamentosRes.data ?? []) as BalcaoPagamentoOs[]) {
      if (!row.os_id) continue
      pagamentosPorOs[row.os_id] = (pagamentosPorOs[row.os_id] ?? 0) + row.valor_centavos
    }
  }

  const sessaoAtual: CaixaSessao | null = sessaoDisponivel
    ? ((sessaoRes.data?.[0] as CaixaSessao | undefined) ?? null)
    : null

  return {
    ordens: (osRes.data ?? []) as unknown as BalcaoOsRow[],
    clientes: (clientesRes.data ?? []) as unknown as ClienteRecord[],
    equipamentos: (equipamentosRes.data ?? []) as BalcaoEquipamento[],
    produtos,
    pagamentosPorOs,
    caixaDisponivel,
    sessaoDisponivel,
    sessaoAtual,
    garantiaPadraoDias: config.garantia_padrao_dias,
  }
}
