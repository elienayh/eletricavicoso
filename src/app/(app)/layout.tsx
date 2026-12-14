import { LogOut } from 'lucide-react'
import { redirect } from 'next/navigation'
import { AppShell, type TopbarNotification } from '@/components/AppShell'
import { getWorkshopConfig } from '@/lib/config'
import { isMissingTableError, type AppRole } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await supabaseServer()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const [{ data: perfil }, { config }, sessaoRes, osProntasRes, saldosRes] = await Promise.all([
    supabase.from('profiles').select('nome, ativo, role').eq('id', user.id).single(),
    getWorkshopConfig(supabase),
    supabase
      .from('caixa_sessoes')
      .select('status')
      .order('aberto_em', { ascending: false })
      .limit(1),
    supabase
      .from('ordens_servico')
      .select('id, numero, clientes(nome)')
      .eq('status', 'pronta')
      .order('updated_at', { ascending: false })
      .limit(5),
    supabase.from('estoque_saldo').select('produto_id, nome, estoque_minimo, saldo'),
  ])

  if (!perfil?.ativo) {
    return (
      <main className="grid min-h-dvh place-items-center bg-paper p-8 text-ink">
        <div className="max-w-md rounded-xl border border-steel bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-2xl font-semibold">Acesso aguardando liberação</h1>
          <p className="mt-2 text-ink/70 dark:text-slate-300">
            Peça ao administrador da oficina ({config.nome_oficina}) para ativar a conta{' '}
            <span className="font-mono text-sm">{user.email}</span>.
          </p>
          <form action="/auth/signout" method="post" className="mt-6">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-steel bg-white px-4 text-sm font-medium transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800"
            >
              <LogOut size={16} aria-hidden="true" />
              Sair e trocar de conta
            </button>
          </form>
        </div>
      </main>
    )
  }

  const sessaoDisponivel = !isMissingTableError(sessaoRes.error)
  const caixaAberto = sessaoDisponivel
    ? ((sessaoRes.data?.[0]?.status ?? 'aberto') === 'aberto')
    : true

  const notificacoes: TopbarNotification[] = []

  for (const os of (osProntasRes.data ?? []) as unknown as {
    id: string
    numero: number
    clientes: { nome: string } | null
  }[]) {
    notificacoes.push({
      id: `os-${os.id}`,
      titulo: `OS #${os.numero} pronta para retirada`,
      detalhe: os.clientes?.nome ?? 'Cliente não informado',
      href: `/os/${os.id}`,
      tipo: 'os',
    })
  }

  for (const item of saldosRes.data ?? []) {
    if (Number(item.saldo) <= Number(item.estoque_minimo)) {
      notificacoes.push({
        id: `est-${item.produto_id}`,
        titulo: `Estoque baixo: ${item.nome}`,
        detalhe: `Saldo ${Number(item.saldo)} (mínimo ${Number(item.estoque_minimo)})`,
        href: '/estoque',
        tipo: 'estoque',
      })
    }
  }

  return (
    <AppShell
      nomeOficina={config.nome_oficina}
      logoUrl={config.logo_url}
      usuarioNome={perfil.nome}
      usuarioEmail={user.email}
      usuarioRole={(perfil.role as AppRole) ?? 'atendente'}
      caixaAberto={caixaAberto}
      notificacoes={notificacoes.slice(0, 10)}
    >
      {children}
    </AppShell>
  )
}
