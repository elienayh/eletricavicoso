export type AppRole = 'admin' | 'atendente' | 'caixa' | 'mecanico'

export type OsStatus =
  | 'orcamento'
  | 'aguardando_aprovacao'
  | 'aprovada'
  | 'em_andamento'
  | 'aguardando_peca'
  | 'pronta'
  | 'entregue'
  | 'cancelada'

export const OS_STATUS_OPTIONS: { value: OsStatus; label: string }[] = [
  { value: 'orcamento', label: 'Orçamento' },
  { value: 'aguardando_aprovacao', label: 'Aguardando aprovação' },
  { value: 'aprovada', label: 'Aprovada' },
  { value: 'em_andamento', label: 'Serviços em andamento' },
  { value: 'aguardando_peca', label: 'Aguardando peça' },
  { value: 'pronta', label: 'Pronta para retirada' },
  { value: 'entregue', label: 'Entregue' },
  { value: 'cancelada', label: 'Cancelada' },
]

export const OS_STATUS_LABEL: Record<OsStatus, string> = Object.fromEntries(
  OS_STATUS_OPTIONS.map((o) => [o.value, o.label])
) as Record<OsStatus, string>

export const OS_STATUS_COLOR: Record<OsStatus, string> = {
  orcamento: 'text-ink/75 dark:text-slate-300',
  aguardando_aprovacao: 'text-amber-700 dark:text-amber-400',
  aprovada: 'text-petrol dark:text-sky-400',
  em_andamento: 'text-petrol dark:text-sky-400',
  aguardando_peca: 'text-amber-700 dark:text-amber-400',
  pronta: 'text-emerald-700 dark:text-emerald-400',
  entregue: 'text-emerald-800 dark:text-emerald-300',
  cancelada: 'text-red-700 dark:text-red-400',
}

export const ROLE_OPTIONS: { value: AppRole; label: string; desc: string }[] = [
  { value: 'admin', label: 'Administrador', desc: 'Acesso total ao Dashboard gerencial, valores financeiros, configurações e equipe' },
  { value: 'atendente', label: 'Atendente', desc: 'Frente de Caixa, clientes, equipamentos, abertura e gestão de OS' },
  { value: 'caixa', label: 'Caixa', desc: 'Frente de Caixa (PDV), vendas, recebimentos e entrega de OS' },
  { value: 'mecanico', label: 'Técnico / Mecânico', desc: 'Frente de Caixa, atualização de andamento e consulta de OS' },
]

export const ROLE_LABEL: Record<AppRole, string> = {
  admin: 'Administrador',
  atendente: 'Atendente',
  caixa: 'Caixa',
  mecanico: 'Técnico',
}

export const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: 'pix', label: 'PIX' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'cartao_credito', label: 'Cartão de Crédito' },
  { value: 'cartao_debito', label: 'Cartão de Débito' },
  { value: 'boleto', label: 'Boleto / Faturado' },
  { value: 'transferencia', label: 'Transferência' },
]

export const PAYMENT_METHOD_LABEL: Record<string, string> = Object.fromEntries(
  PAYMENT_METHODS.map((m) => [m.value, m.label])
)

export const BR_STATES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '')
}

export function maskCpfCnpj(value: string): string {
  const d = onlyDigits(value).slice(0, 14)
  if (d.length <= 11) {
    return d
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1-$2')
  }
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

export function maskPhone(value: string): string {
  const d = onlyDigits(value).slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export function maskCep(value: string): string {
  const d = onlyDigits(value).slice(0, 8)
  if (d.length <= 5) return d
  return `${d.slice(0, 5)}-${d.slice(5)}`
}

export function getWhatsAppUrl(phone?: string | null): string | null {
  if (!phone) return null
  const d = onlyDigits(phone)
  if (d.length < 10) return null
  const withCountry = d.startsWith('55') && d.length >= 12 ? d : `55${d}`
  return `https://wa.me/${withCountry}`
}

export function formatCurrency(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

export function parseCurrencyToCents(raw: string): number {
  const cleaned = raw.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')
  const value = Number.parseFloat(cleaned)
  if (!Number.isFinite(value) || value < 0) return 0
  return Math.round(value * 100)
}

export function formatCentsForInput(centavos: number): string {
  return (centavos / 100).toFixed(2).replace('.', ',')
}

export function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = value.length === 10 ? new Date(`${value}T12:00:00`) : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('pt-BR')
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('does not exist') || error.message?.includes('Could not find the table'))
  )
}

export function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    Boolean(error.message?.includes('column') && error.message?.includes('does not exist')) ||
    Boolean(error.message?.includes('Could not find the'))
  )
}

export function sanitizeLogoUrl(url?: string | null): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (/^\/(?!\/)[A-Za-z0-9._\-\/]+$/.test(trimmed) && !trimmed.includes('..')) return trimmed
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return trimmed
  return null
}
