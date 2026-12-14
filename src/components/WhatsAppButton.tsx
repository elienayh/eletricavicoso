import { MessageCircle } from 'lucide-react'
import { getWhatsAppUrl } from '@/lib/format'

export function WhatsAppButton({
  phone,
  compact = false,
}: {
  phone?: string | null
  compact?: boolean
}) {
  const url = getWhatsAppUrl(phone)
  if (!url) return null

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title="Abrir conversa no WhatsApp"
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 font-medium text-emerald-800 whitespace-nowrap transition hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60 ${
        compact ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-xs'
      }`}
    >
      <MessageCircle size={15} aria-hidden="true" />
      <span>WhatsApp</span>
    </a>
  )
}
