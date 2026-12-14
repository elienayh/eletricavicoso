import { DEFAULT_WORKSHOP_CONFIG, getWorkshopConfig } from '@/lib/config'
import { supabaseServer } from '@/lib/supabase/server'
import { LoginForm } from './LoginForm'

export const dynamic = 'force-dynamic'

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>
}) {
  const { erro } = await searchParams
  let config = DEFAULT_WORKSHOP_CONFIG

  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      const supabase = await supabaseServer()
      const res = await getWorkshopConfig(supabase)
      config = res.config
    }
  } catch {}

  return (
    <main className="grid min-h-dvh md:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-ink md:block" aria-hidden>
        {[90, 70, 50, 30].map((s, i) => (
          <div
            key={s}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border"
            style={{
              width: `${s}%`,
              aspectRatio: '1',
              borderColor: i === 3 ? '#e8a317' : 'rgba(217,224,228,.18)',
              borderWidth: i === 3 ? 3 : 1,
            }}
          />
        ))}
        <p className="absolute bottom-10 left-10 max-w-xs text-lg leading-snug text-steel">
          Cada peça que entra na bancada tem nome, prazo e histórico.
        </p>
      </section>
      <section className="flex items-center justify-center p-8">
        <LoginForm
          erroInicial={erro}
          nomeOficina={config.nome_oficina}
          logoUrl={config.logo_url}
        />
      </section>
    </main>
  )
}
