'use client'

import { Download, Share, X } from 'lucide-react'
import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = useState(false)
  const [isIOS, setIsIOS] = useState(false)

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    setIsInstalled(isStandalone)

    const ua = window.navigator.userAgent.toLowerCase()
    setIsIOS(/iphone|ipad|ipod/.test(ua))

    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }

    const onInstalled = () => {
      setIsInstalled(true)
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function install() {
    if (!deferredPrompt) return false
    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setIsInstalled(true)
      setDeferredPrompt(null)
      return true
    }
    return false
  }

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  }
}

export function PWAInstallButton({
  variant = 'footer',
}: {
  variant?: 'footer' | 'menu'
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall()
  const [showIOSGuide, setShowIOSGuide] = useState(false)

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null
  }

  const handleClick = () => {
    if (isInstallable) {
      void install()
    } else if (isIOS) {
      setShowIOSGuide(true)
    }
  }

  return (
    <>
      {variant === 'menu' ? (
        <button
          type="button"
          onClick={handleClick}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-petrol hover:bg-paper dark:text-sky-400 dark:hover:bg-slate-800"
        >
          <Download size={14} aria-hidden="true" />
          Instalar aplicativo
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3 text-xs font-medium text-slate-200 whitespace-nowrap transition hover:border-sky-400 hover:text-white"
        >
          <Download size={14} aria-hidden="true" />
          Instalar app no celular
        </button>
      )}

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/apple-touch-icon.png"
                  alt="Ícone Elétrica Viçoso"
                  className="h-11 w-11 rounded-xl border border-slate-200 dark:border-slate-700"
                />
                <div>
                  <h3 id="ios-install-title" className="text-base font-semibold">
                    Instalar no iPhone / iPad
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Acesso rápido na tela inicial
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Fechar instruções"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <ol className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#0284C7]">01.</span>
                <span>
                  Toque no botão{' '}
                  <strong className="inline-flex items-center gap-1 text-slate-900 dark:text-white">
                    Compartilhar <Share size={13} aria-hidden="true" />
                  </strong>{' '}
                  na barra do Safari.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#0284C7]">02.</span>
                <span>
                  Role para baixo e toque em{' '}
                  <strong className="text-slate-900 dark:text-white">
                    Adicionar à Tela de Início
                  </strong>
                  .
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 h-10 w-full rounded-lg bg-[#0284C7] text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  )
}
