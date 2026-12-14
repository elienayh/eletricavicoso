import { LandingPageClient } from '@/components/LandingPageClient'
import { DEFAULT_WORKSHOP_CONFIG, getWorkshopConfig } from '@/lib/config'
import { DEFAULT_LANDING_CONFIG, getLandingPageConfig } from '@/lib/landing'
import { supabaseServer } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  let nomeOficina = DEFAULT_WORKSHOP_CONFIG.nome_oficina
  let logoUrl = DEFAULT_WORKSHOP_CONFIG.logo_url
  let landing = DEFAULT_LANDING_CONFIG
  let isAuthenticated = false

  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      const supabase = await supabaseServer()
      const [{ data: userData }, workshopRes, landingRes] = await Promise.all([
        supabase.auth.getUser(),
        getWorkshopConfig(supabase),
        getLandingPageConfig(supabase),
      ])
      nomeOficina = workshopRes.config.nome_oficina
      logoUrl = workshopRes.config.logo_url
      landing = landingRes.landing
      isAuthenticated = Boolean(userData?.user)
    }
  } catch {}

  return (
    <LandingPageClient
      nomeOficina={nomeOficina}
      logoUrl={logoUrl}
      landing={landing}
      isAuthenticated={isAuthenticated}
    />
  )
}
