'use client'
import { useEffect, useState } from 'react'
import { WorkshopBrand } from '@/components/WorkshopBrand'
import { supabaseBrowser } from '@/lib/supabase/client'

const mensagensErro: Record<string, string> = {
  oauth: 'O login com o Google foi cancelado ou recusado.',
  callback: 'Não foi possível concluir a autenticação com o Google. Tente novamente.',
  '1': 'Não foi possível concluir a autenticação com o Google. Tente novamente.',
}

export function LoginForm({
  erroInicial,
  nomeOficina,
  logoUrl,
}: {
  erroInicial?: string
  nomeOficina: string
  logoUrl?: string | null
}) {
  const [carregando, setCarregando] = useState(false)
  const [emIframe, setEmIframe] = useState(false)
  const [erro, setErro] = useState<string | null>(
    erroInicial ? (mensagensErro[erroInicial] ?? 'Falha ao entrar com o Google.') : null
  )

  useEffect(() => {
    setEmIframe(window.self !== window.top)
  }, [])

  async function entrar() {
    setCarregando(true)
    setErro(null)
    try {
      const { error } = await supabaseBrowser().auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      })
      if (error) {
        setErro('Não foi possível iniciar o login com o Google. Verifique a configuração do provedor.')
        setCarregando(false)
      }
    } catch {
      setErro('Não foi possível conectar ao serviço de autenticação.')
      setCarregando(false)
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-steel bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-5">
        <WorkshopBrand nome={nomeOficina} logoUrl={logoUrl} />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-slate-100">
        Acessar sistema
      </h1>
      <p className="mt-1.5 text-sm text-ink/70 dark:text-slate-400">
        Entre com sua conta Google para acessar a oficina.
      </p>
      {erro && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
        >
          {erro}
        </p>
      )}
      {emIframe && (
        <p className="mt-4 rounded-lg border border-steel bg-paper px-3.5 py-2.5 text-sm text-ink/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          O login do Google não abre dentro da pré-visualização embutida.{' '}
          <a
            href="/login"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-petrol underline underline-offset-2 hover:text-petrol-dark dark:text-sky-400"
          >
            Abrir em nova aba
          </a>
          .
        </p>
      )}
      <button
        type="button"
        onClick={entrar}
        disabled={carregando}
        className="mt-7 flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-steel bg-white font-medium text-ink shadow-sm transition hover:border-petrol disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-sky-400"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
          <path fill="#FBBC05" d="M10.5 28.7a14.500 14.500 0 010-9.400l-7.900-6.100a24 24 0 000 21.600l7.900-6.100z" />
          <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.500-5.800c-2.100 1.400-4.800 2.300-8.400 2.300-6.300 0-11.600-4-13.500-9.800l-7.900 6.100C6.500 42.600 14.600 48 24 48z" />
        </svg>
        {carregando ? 'Abrindo o Google…' : 'Entrar com Google'}
      </button>
      <p className="mt-4 text-xs text-ink/60 dark:text-slate-400">
        Novos usuários entram após a liberação do administrador.
      </p>
    </div>
  )
}
