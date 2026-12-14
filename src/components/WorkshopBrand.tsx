export function WorkshopBrand({
  nome,
  logoUrl,
  dark = false,
}: {
  nome: string
  logoUrl?: string | null
  dark?: boolean
}) {
  const resolvedLogo = logoUrl || '/logo-ev.png'

  return (
    <div className="flex items-center gap-3 min-w-0">
      <img
        src={resolvedLogo}
        alt={`Logo ${nome}`}
        referrerPolicy="no-referrer"
        className={`h-9 w-9 shrink-0 rounded-lg bg-[#05070D] object-contain p-0.5 ${
          dark
            ? 'ring-1 ring-white/15'
            : 'border border-slate-300 shadow-xs dark:border-slate-700'
        }`}
      />
      <span
        className={`truncate font-semibold tracking-tight ${
          dark ? 'text-base text-white' : 'text-lg text-ink dark:text-slate-100'
        }`}
      >
        {nome}
      </span>
    </div>
  )
}
