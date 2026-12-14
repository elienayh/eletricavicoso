import {
  AdminDashboardClient,
  type AdminCaixaRow,
  type AdminOsRow,
  type AdminSaldoRow,
} from '@/components/AdminDashboardClient'
import { FrenteDeCaixaBalcao } from '@/components/FrenteDeCaixaBalcao'
import { loadFrenteDeCaixaData } from '@/lib/frente-caixa-data'
import { isMissingTableError, type AppRole } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'

export default async function Painel() {
  const supabase = await supabaseServer()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: perfil } = user
    ? await supabase.from('profiles').select('nome, role').eq('id', user.id).single()
    : { data: null }

  const role = (perfil?.role as AppRole) ?? 'atendente'

  // Regra de roteamento inicial: perfis operacionais caem diretamente no Frente de Caixa
  if (role !== 'admin') {
    const dados = await loadFrenteDeCaixaData(supabase)
    return (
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
    )
  }

  // Painel Gerencial exclusivo do Administrador
  const [osRes, estoqueRes, caixaRes, clientesCountRes] = await Promise.all([
    supabase
      .from('ordens_servico')
      .select(
        'id, numero, status, defeito_relatado, desconto_centavos, prazo, created_at, entregue_em, clientes(nome), equipamentos(tipo, marca, modelo), os_itens(qtd, preco_centavos)'
      )
      .order('created_at', { ascending: false }),
    supabase.from('estoque_saldo').select('produto_id, nome, estoque_minimo, saldo'),
    supabase
      .from('caixa_movimentos')
      .select('id, tipo, categoria, valor_centavos, os_id, criado_em')
      .order('criado_em', { ascending: false }),
    supabase
      .from('clientes')
      .select('id', { count: 'exact', head: true })
      .is('arquivado_em', null),
  ])

  const caixaDisponivel = !isMissingTableError(caixaRes.error)

  return (
    <AdminDashboardClient
      ordens={(osRes.data ?? []) as unknown as AdminOsRow[]}
      movimentos={
        caixaDisponivel ? ((caixaRes.data ?? []) as unknown as AdminCaixaRow[]) : []
      }
      saldos={(estoqueRes.data ?? []) as unknown as AdminSaldoRow[]}
      totalClientes={clientesCountRes.count ?? 0}
      caixaDisponivel={caixaDisponivel}
    />
  )
}
