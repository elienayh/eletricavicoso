import { getWorkshopConfig } from '@/lib/config'
import { isMissingTableError, type AppRole } from '@/lib/format'
import { getLandingPageConfig } from '@/lib/landing'
import { supabaseServer } from '@/lib/supabase/server'
import { ConfiguracoesClient } from './ConfiguracoesClient'

export default async function ConfiguracoesPage() {
  const supabase = await supabaseServer()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [{ data: perfilAtual }, configRes, landingRes, { data: perfis }, convitesRes] =
    await Promise.all([
      supabase.from('profiles').select('id, role').eq('id', user!.id).single(),
      getWorkshopConfig(supabase),
      getLandingPageConfig(supabase),
      supabase
        .from('profiles')
        .select('id, nome, email, role, ativo, created_at')
        .order('created_at', { ascending: true }),
      supabase
        .from('funcionarios_convites')
        .select('email, nome, role, ativo, created_at')
        .order('created_at', { ascending: false }),
    ])

  const convitesMissing = isMissingTableError(convitesRes.error)

  return (
    <ConfiguracoesClient
      currentUserId={user!.id}
      role={(perfilAtual?.role as AppRole) ?? 'atendente'}
      initialConfig={configRes.config}
      migrationMissing={configRes.migrationMissing || convitesMissing}
      initialLanding={landingRes.landing}
      landingMigrationMissing={landingRes.migrationMissing}
      initialPerfis={perfis ?? []}
      initialConvites={convitesMissing ? [] : (convitesRes.data ?? [])}
    />
  )
}
