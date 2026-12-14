'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  BarChart3,
  Bell,
  Boxes,
  ChevronDown,
  LayoutDashboard,
  Lock,
  LockOpen,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingBasket,
  Store,
  Sun,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { ROLE_LABEL, type AppRole } from '@/lib/format'
import { PWAInstallButton } from './PWAInstallButton'
import { WorkshopBrand } from './WorkshopBrand'

export interface TopbarNotification {
  id: string
  titulo: string
  detalhe: string
  href: string
  tipo: 'estoque' | 'os'
}

function getInitials(nome?: string | null, email?: string | null): string {
  const base = (nome || email || 'U').trim()
  const parts = base.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return base.slice(0, 2).toUpperCase()
}

export function AppShell({
  nomeOficina,
  logoUrl,
  usuarioNome,
  usuarioEmail,
  usuarioRole,
  caixaAberto,
  notificacoes,
  children,
}: {
  nomeOficina: string
  logoUrl?: string | null
  usuarioNome?: string | null
  usuarioEmail?: string | null
  usuarioRole: AppRole
  caixaAberto: boolean
  notificacoes: TopbarNotification[]
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [recolhido, setRecolhido] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [temaEscuro, setTemaEscuro] = useState(false)
  const [telaCheia, setTelaCheia] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [perfilOpen, setPerfilOpen] = useState(false)

  const notifRef = useRef<HTMLDivElement>(null)
  const perfilRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      const savedSidebar = localStorage.getItem('ev_sidebar_recolhido')
      if (savedSidebar === 'false') setRecolhido(false)
      const savedTheme = localStorage.getItem('ev_theme')
      const isDark = savedTheme === 'dark'
      setTemaEscuro(isDark)
      document.documentElement.classList.toggle('dark', isDark)
    } catch {}

    const onFullscreen = () => setTelaCheia(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => document.removeEventListener('fullscreenchange', onFullscreen)
  }, [])

  useEffect(() => {
    setMobileMenuOpen(false)
    setNotifOpen(false)
    setPerfilOpen(false)
  }, [pathname])

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
      if (perfilRef.current && !perfilRef.current.contains(e.target as Node)) {
        setPerfilOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  function alternarSidebar() {
    setRecolhido((prev) => {
      const next = !prev
      try {
        localStorage.setItem('ev_sidebar_recolhido', String(next))
      } catch {}
      return next
    })
  }

  function alternarTema() {
    setTemaEscuro((prev) => {
      const next = !prev
      document.documentElement.classList.toggle('dark', next)
      try {
        localStorage.setItem('ev_theme', next ? 'dark' : 'light')
      } catch {}
      return next
    })
  }

  async function alternarTelaCheia() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {}
  }

  const nav =
    usuarioRole === 'admin'
      ? [
          { href: '/painel', label: 'Dashboard', Icon: LayoutDashboard },
          { href: '/caixa', label: 'Frente de Caixa (PDV)', Icon: Store },
          { href: '/os', label: 'Ordens de serviço', Icon: Wrench },
          { href: '/clientes', label: 'Clientes', Icon: Users },
          { href: '/estoque', label: 'Estoque', Icon: Boxes },
          { href: '/relatorios', label: 'Relatórios', Icon: BarChart3 },
          { href: '/configuracoes', label: 'Configurações', Icon: Settings },
        ]
      : [
          { href: '/painel', label: 'Frente de Caixa', Icon: Store },
          { href: '/os', label: 'Ordens de serviço', Icon: Wrench },
          { href: '/clientes', label: 'Clientes', Icon: Users },
          { href: '/estoque', label: 'Estoque', Icon: Boxes },
        ]

  const isActiveLink = (href: string) => {
    if (href === '/painel') return pathname === '/painel'
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const activeNav = nav.find((item) => isActiveLink(item.href))
  const pdvHref = usuarioRole === 'admin' ? '/caixa' : '/painel'

  return (
    <div className="min-h-dvh flex bg-paper text-ink print:block print:min-h-0 print:bg-white print:text-slate-900">
      {/* Backdrop mobile drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/55 md:hidden print:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mini-Sidebar Desktop (~72px) + Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-slate-900 dark:bg-slate-950 text-slate-200 border-r border-slate-800 print:hidden transition-all duration-150 md:sticky md:top-0 md:h-dvh md:shrink-0 ${
          mobileMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full w-64 md:translate-x-0'
        } ${recolhido ? 'md:w-[72px]' : 'md:w-[240px]'}`}
      >
        <div
          className={`flex h-14 items-center border-b border-slate-800 px-3.5 ${
            recolhido ? 'md:justify-center md:px-2' : 'justify-between'
          }`}
        >
          <Link
            href="/painel"
            title={nomeOficina}
            className="min-w-0 focus-visible:rounded-md"
          >
            {recolhido ? (
              <>
                <div className="md:hidden">
                  <WorkshopBrand nome={nomeOficina} logoUrl={logoUrl} dark />
                </div>
                <div className="hidden md:flex items-center justify-center">
                  <img
                    src={logoUrl || '/logo-ev.png'}
                    alt={`Logo ${nomeOficina}`}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 rounded-lg bg-[#05070D] object-contain p-0.5 ring-1 ring-white/15"
                  />
                </div>
              </>
            ) : (
              <WorkshopBrand nome={nomeOficina} logoUrl={logoUrl} dark />
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="ml-auto rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white md:hidden"
            aria-label="Fechar menu"
          >
            <X size={18} />
          </button>

          {!recolhido && (
            <button
              type="button"
              onClick={alternarSidebar}
              aria-label="Recolher menu lateral"
              className="hidden md:inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <PanelLeftClose size={17} aria-hidden="true" />
            </button>
          )}
        </div>

        {recolhido && (
          <div className="hidden md:flex justify-center border-b border-slate-800/70 py-2">
            <button
              type="button"
              onClick={alternarSidebar}
              aria-label="Expandir menu lateral"
              className="group relative flex h-9 w-11 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <PanelLeftOpen size={17} aria-hidden="true" />
              <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg ring-1 ring-white/15 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                Expandir menu
              </span>
            </button>
          </div>
        )}

        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3" aria-label="Principal">
          {nav.map(({ href, label, Icon }) => {
            const active = isActiveLink(href)
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex items-center rounded-lg text-sm whitespace-nowrap transition ${
                  recolhido
                    ? 'gap-3 px-3 py-2.5 md:justify-center md:px-0 md:py-2.5'
                    : 'gap-3 px-3 py-2.5'
                } ${
                  active
                    ? 'bg-sky-600 font-medium text-white shadow-xs'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon size={19} aria-hidden="true" className="shrink-0" />
                <span className={recolhido ? 'md:hidden' : ''}>{label}</span>
                {recolhido && (
                  <span className="pointer-events-none hidden md:block absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg ring-1 ring-white/15 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                    {label}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>

        <div className="border-t border-slate-800 p-2.5">
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className={`group relative flex w-full items-center rounded-lg py-2.5 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white ${
                recolhido ? 'gap-3 px-3 md:justify-center md:px-0' : 'gap-3 px-3'
              }`}
            >
              <LogOut size={18} aria-hidden="true" className="shrink-0" />
              <span className={recolhido ? 'md:hidden' : ''}>Sair do sistema</span>
              {recolhido && (
                <span className="pointer-events-none hidden md:block absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg ring-1 ring-white/15 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  Sair
                </span>
              )}
            </button>
          </form>
        </div>
      </aside>

      {/* Área principal + Topbar Utilitária */}
      <div className="flex min-w-0 flex-1 flex-col print:block">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-steel bg-white/95 px-4 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95 sm:px-6 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) {
                  setMobileMenuOpen((v) => !v)
                } else {
                  alternarSidebar()
                }
              }}
              aria-label="Alternar menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-steel bg-white text-ink transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <Menu size={18} aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2.5 min-w-0 text-sm">
              <span className="font-semibold text-ink dark:text-slate-100 truncate">
                {activeNav?.label ?? nomeOficina}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                  caixaAberto
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {caixaAberto ? (
                  <LockOpen size={13} aria-hidden="true" />
                ) : (
                  <Lock size={13} aria-hidden="true" />
                )}
                {caixaAberto ? 'Caixa Aberto' : 'Caixa Fechado'}
              </span>
            </div>
          </div>

          {/* Utilitários à direita */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href={pdvHref}
              title="Atalho Rápido PDV (Frente de Caixa)"
              aria-label="Atalho Rápido PDV"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-steel bg-white px-2.5 text-xs font-medium text-ink transition hover:border-petrol hover:text-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <ShoppingBasket size={16} className="text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <span className="hidden lg:inline">PDV</span>
            </Link>

            {/* Notificações reais */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v)
                  setPerfilOpen(false)
                }}
                aria-label={`Notificações (${notificacoes.length})`}
                title="Notificações"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-steel bg-white text-ink transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Bell size={17} aria-hidden="true" />
                {notificacoes.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-md bg-red-500 px-1 font-mono text-[10px] font-semibold text-white">
                    {notificacoes.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-steel bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  <div className="border-b border-steel px-2.5 py-2 dark:border-slate-800">
                    <p className="text-xs font-semibold text-ink dark:text-slate-100">
                      Alertas operacionais ({notificacoes.length})
                    </p>
                  </div>
                  {notificacoes.length === 0 ? (
                    <p className="px-3 py-5 text-center text-xs text-ink/60 dark:text-slate-400">
                      Nenhum alerta de estoque ou OS pendente.
                    </p>
                  ) : (
                    <ul className="max-h-72 overflow-y-auto divide-y divide-steel/60 dark:divide-slate-800">
                      {notificacoes.map((n) => (
                        <li key={n.id}>
                          <Link
                            href={n.href}
                            onClick={() => setNotifOpen(false)}
                            className="block rounded-lg px-2.5 py-2 text-xs transition hover:bg-paper dark:hover:bg-slate-800"
                          >
                            <p className="font-semibold text-ink dark:text-slate-100">{n.titulo}</p>
                            <p className="mt-0.5 text-ink/65 dark:text-slate-400">{n.detalhe}</p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Alternar tema claro/escuro */}
            <button
              type="button"
              onClick={alternarTema}
              aria-label={temaEscuro ? 'Ativar tema claro' : 'Ativar tema escuro'}
              title={temaEscuro ? 'Modo Claro' : 'Modo Escuro'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-steel bg-white text-ink transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
            >
              {temaEscuro ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
            </button>

            {/* Tela cheia */}
            <button
              type="button"
              onClick={alternarTelaCheia}
              aria-label={telaCheia ? 'Sair da tela cheia' : 'Modo tela cheia'}
              title={telaCheia ? 'Sair da tela cheia' : 'Tela cheia'}
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-steel bg-white text-ink transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {telaCheia ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
            </button>

            {/* Avatar / Perfil */}
            <div ref={perfilRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setPerfilOpen((v) => !v)
                  setNotifOpen(false)
                }}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-steel bg-white pl-1.5 pr-2.5 text-left transition hover:border-petrol dark:border-slate-700 dark:bg-slate-800"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-sky-600 font-mono text-[11px] font-semibold text-white">
                  {getInitials(usuarioNome, usuarioEmail)}
                </span>
                <span className="hidden md:block max-w-[130px] truncate text-xs font-medium text-ink dark:text-slate-100">
                  {usuarioNome || usuarioEmail}
                </span>
                <ChevronDown size={13} className="text-ink/55 dark:text-slate-400" aria-hidden="true" />
              </button>

              {perfilOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl border border-steel bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  <div className="border-b border-steel px-3 py-2.5 dark:border-slate-800">
                    <p className="truncate text-sm font-semibold text-ink dark:text-slate-100">
                      {usuarioNome || 'Operador'}
                    </p>
                    <p className="truncate text-xs text-ink/65 dark:text-slate-400">
                      {ROLE_LABEL[usuarioRole] ?? usuarioRole}
                      {usuarioEmail ? ` · ${usuarioEmail}` : ''}
                    </p>
                  </div>
                  <div className="mt-1 space-y-1">
                    <PWAInstallButton variant="menu" />
                    {usuarioRole === 'admin' && (
                      <Link
                        href="/configuracoes"
                        onClick={() => setPerfilOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink hover:bg-paper dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Settings size={14} aria-hidden="true" />
                        Configurações da oficina
                      </Link>
                    )}
                    <form action="/auth/signout" method="post">
                      <button
                        type="submit"
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <LogOut size={14} aria-hidden="true" />
                        Sair da conta
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6 print:p-0">{children}</main>
      </div>
    </div>
  )
}
