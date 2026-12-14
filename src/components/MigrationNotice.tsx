import { AlertTriangle } from 'lucide-react'

export function MigrationNotice({
  tabela,
  arquivo = 'supabase/migrations/0002_config_caixa.sql',
}: {
  tabela: string
  arquivo?: string
}) {
  return (
    <div
      role="alert"
      className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 shadow-sm dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100"
    >
      <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
      <div>
        <p className="font-medium">Tabela <span className="font-mono">{tabela}</span> ainda não existe no Supabase.</p>
        <p className="mt-1 text-amber-900/80 dark:text-amber-200/80">
          Execute o script <span className="font-mono">{arquivo}</span> no SQL Editor do seu projeto Supabase para ativar este recurso.
        </p>
      </div>
    </div>
  )
}
