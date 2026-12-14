import type { AppRole } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'
import { ClientesClient } from './ClientesClient'

export default async function ClientesPage() {
  const supabase = await supabaseServer()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [{ data: perfil }, { data: clientes }, { data: equipamentos }, { data: ordens }] =
    await Promise.all([
      supabase.from('profiles').select('role').eq('id', user!.id).single(),
      supabase.from('clientes').select('*').order('nome', { ascending: true }),
      supabase.from('equipamentos').select('*').order('created_at', { ascending: false }),
      supabase.from('ordens_servico').select('id, cliente_id, numero, status'),
    ])

  return (
    <ClientesClient
      initialClientes={clientes ?? []}
      initialEquipamentos={equipamentos ?? []}
      initialOrdens={ordens ?? []}
      role={(perfil?.role as AppRole) ?? 'atendente'}
    />
  )
}
