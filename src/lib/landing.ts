import type { SupabaseClient } from '@supabase/supabase-js'
import { isMissingTableError } from './format'

export type LandingServiceIcon =
  | 'zap'
  | 'hammer'
  | 'wrench'
  | 'lightbulb'
  | 'shield'
  | 'plug'
  | 'building'
  | 'settings'

export const SERVICE_ICON_OPTIONS: { value: LandingServiceIcon; label: string }[] = [
  { value: 'zap', label: 'Raio / Elétrica' },
  { value: 'wrench', label: 'Chave / Manutenção' },
  { value: 'settings', label: 'Motores / Sistemas' },
  { value: 'plug', label: 'Componentes / Automação' },
  { value: 'shield', label: 'Proteção / Disjuntores' },
  { value: 'lightbulb', label: 'Iluminação LED' },
  { value: 'building', label: 'Indústria / Comercial' },
  { value: 'hammer', label: 'Ferramentas / Oficina' },
]

export interface LandingServiceItem {
  id: string
  icone: LandingServiceIcon
  titulo: string
  descricao: string
}

export interface LandingPageConfig {
  id: number
  hero_titulo: string
  hero_subtitulo: string
  hero_cta_texto: string
  hero_cta_secundario_texto: string
  servicos_itens: LandingServiceItem[]
  ano_fundacao: number
  sobre_titulo: string
  sobre_texto: string
  razao_social: string
  cnpj: string
  telefone: string
  whatsapp_numero: string
  endereco: string
  cep: string
  horario_atendimento: string
  google_maps_embed_url: string
}

export const DEFAULT_GOOGLE_MAPS_EMBED =
  'https://maps.google.com/maps?q=Rua%20Jos%C3%A9%20Grillo%2C%20511%2C%20Centro%2C%20Espera%20Feliz%20-%20MG%2C%2036830-000&t=&z=16&ie=UTF8&iwloc=&output=embed'

const LEGACY_HERO_TITULO =
  'Soluções completas em materiais elétricos, construção e instalações em Espera Feliz'

export const DEFAULT_LANDING_CONFIG: LandingPageConfig = {
  id: 1,
  hero_titulo:
    'Rebobinagem de motores elétricos e manutenção técnica com precisão em Espera Feliz',
  hero_subtitulo:
    'Desde 2010 no Centro de Espera Feliz – MG oferecendo rebobinagem Classe F/H, manutenção preventiva e corretiva de motores, bombas d’água, painéis elétricos e materiais elétricos de primeira linha.',
  hero_cta_texto: 'Solicitar orçamento no WhatsApp',
  hero_cta_secundario_texto: 'Conheça nossos serviços',
  servicos_itens: [
    {
      id: 'rebobinagem-motores',
      icone: 'zap',
      titulo: 'Rebobinagem Técnica de Motores',
      descricao:
        'Rebobinagem de motores elétricos monofásicos e trifásicos com fios de cobre eletrolítico de primeira linha, isolantes Classe F/H e impregnação em verniz isolante.',
    },
    {
      id: 'manutencao-motores',
      icone: 'wrench',
      titulo: 'Manutenção Corretiva e Preventiva',
      descricao:
        'Diagnóstico completo, substituição de rolamentos, retentores e capacitores, recuperação mecânica de eixos e tampas e testes em bancada para eliminar paradas inesperadas.',
    },
    {
      id: 'bombas-paineis',
      icone: 'settings',
      titulo: 'Bombas, Geradores e Painéis Elétricos',
      descricao:
        'Manutenção de bombas centrífugas e submersas, alternadores, compressores e montagem de quadros de comando para indústrias, propriedades rurais e comércios.',
    },
    {
      id: 'materiais-eletricos',
      icone: 'plug',
      titulo: 'Materiais Elétricos e Componentes',
      descricao:
        'Estoque completo no balcão de cabos, disjuntores, contatores, relés térmicos, capacitores, rolamentos e iluminação LED para reposição e instalações.',
    },
  ],
  ano_fundacao: 2010,
  sobre_titulo: 'Tradição e confiabilidade técnica desde 2010 em Espera Feliz',
  sobre_texto:
    'Em atividade no Centro de Espera Feliz – MG desde 2010, a Elétrica Viçoso alia oficina especializada em rebobinagem e recuperação de motores elétricos com atendimento técnico transparente, bancada de testes e estoque completo de componentes para indústrias, propriedades rurais, comércios e residências da região.',
  razao_social: 'Eliabe Toledo Viçoso',
  cnpj: '11.493.276/0001-75',
  telefone: '(32) 3746-2264',
  whatsapp_numero: '3237462264',
  endereco: 'Rua José Grillo, 511 – Centro, Espera Feliz – MG',
  cep: '36830-000',
  horario_atendimento: 'Segunda a sexta: 07h30 às 18h00 · Sábado: 07h30 às 12h00',
  google_maps_embed_url: DEFAULT_GOOGLE_MAPS_EMBED,
}

const VALID_ICONS = new Set<LandingServiceIcon>(SERVICE_ICON_OPTIONS.map((o) => o.value))

export function sanitizeMapsEmbedUrl(raw?: string | null): string {
  if (!raw) return DEFAULT_GOOGLE_MAPS_EMBED
  const trimmed = raw.trim()
  if (!trimmed) return DEFAULT_GOOGLE_MAPS_EMBED

  const srcMatch = trimmed.match(/src=["']([^"']+)["']/i)
  const candidate = srcMatch ? srcMatch[1].trim() : trimmed

  try {
    const parsed = new URL(candidate)
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'www.google.com' ||
        parsed.hostname === 'maps.google.com' ||
        parsed.hostname === 'google.com')
    ) {
      return parsed.toString()
    }
  } catch {}

  return DEFAULT_GOOGLE_MAPS_EMBED
}

function normalizeServices(raw: unknown): LandingServiceItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_LANDING_CONFIG.servicos_itens
  }
  const items: LandingServiceItem[] = []
  raw.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return
    const item = entry as Record<string, unknown>
    const titulo = typeof item.titulo === 'string' ? item.titulo.trim() : ''
    const descricao = typeof item.descricao === 'string' ? item.descricao.trim() : ''
    if (!titulo) return
    const iconeRaw = typeof item.icone === 'string' ? (item.icone as LandingServiceIcon) : 'zap'
    items.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `servico-${idx + 1}`,
      icone: VALID_ICONS.has(iconeRaw) ? iconeRaw : 'zap',
      titulo,
      descricao,
    })
  })
  return items.length > 0 ? items : DEFAULT_LANDING_CONFIG.servicos_itens
}

export async function getLandingPageConfig(supabase: SupabaseClient): Promise<{
  landing: LandingPageConfig
  migrationMissing: boolean
}> {
  const { data, error } = await supabase
    .from('landing_page_config')
    .select('*')
    .eq('id', 1)
    .maybeSingle()

  if (error) {
    return {
      landing: DEFAULT_LANDING_CONFIG,
      migrationMissing: isMissingTableError(error),
    }
  }

  if (!data) {
    return {
      landing: DEFAULT_LANDING_CONFIG,
      migrationMissing: false,
    }
  }

  // Se o registro ainda estiver com o seed inicial antigo intacto, aplica os novos textos técnicos padrão
  const isUntouchedLegacySeed =
    data.hero_titulo === LEGACY_HERO_TITULO &&
    data.sobre_titulo === 'Tradição e confiança desde 2010 em Espera Feliz'

  if (isUntouchedLegacySeed) {
    return {
      landing: {
        ...DEFAULT_LANDING_CONFIG,
        ano_fundacao:
          typeof data.ano_fundacao === 'number' && data.ano_fundacao >= 1900
            ? data.ano_fundacao
            : DEFAULT_LANDING_CONFIG.ano_fundacao,
        razao_social: data.razao_social || DEFAULT_LANDING_CONFIG.razao_social,
        cnpj: data.cnpj || DEFAULT_LANDING_CONFIG.cnpj,
        telefone: data.telefone || DEFAULT_LANDING_CONFIG.telefone,
        whatsapp_numero: data.whatsapp_numero || DEFAULT_LANDING_CONFIG.whatsapp_numero,
        endereco: data.endereco || DEFAULT_LANDING_CONFIG.endereco,
        cep: data.cep || DEFAULT_LANDING_CONFIG.cep,
        horario_atendimento:
          data.horario_atendimento || DEFAULT_LANDING_CONFIG.horario_atendimento,
        google_maps_embed_url: sanitizeMapsEmbedUrl(data.google_maps_embed_url),
      },
      migrationMissing: false,
    }
  }

  return {
    landing: {
      id: data.id ?? 1,
      hero_titulo: data.hero_titulo || DEFAULT_LANDING_CONFIG.hero_titulo,
      hero_subtitulo: data.hero_subtitulo || DEFAULT_LANDING_CONFIG.hero_subtitulo,
      hero_cta_texto: data.hero_cta_texto || DEFAULT_LANDING_CONFIG.hero_cta_texto,
      hero_cta_secundario_texto:
        data.hero_cta_secundario_texto || DEFAULT_LANDING_CONFIG.hero_cta_secundario_texto,
      servicos_itens: normalizeServices(data.servicos_itens),
      ano_fundacao:
        typeof data.ano_fundacao === 'number' && data.ano_fundacao >= 1900
          ? data.ano_fundacao
          : DEFAULT_LANDING_CONFIG.ano_fundacao,
      sobre_titulo: data.sobre_titulo || DEFAULT_LANDING_CONFIG.sobre_titulo,
      sobre_texto: data.sobre_texto || DEFAULT_LANDING_CONFIG.sobre_texto,
      razao_social: data.razao_social || DEFAULT_LANDING_CONFIG.razao_social,
      cnpj: data.cnpj || DEFAULT_LANDING_CONFIG.cnpj,
      telefone: data.telefone || DEFAULT_LANDING_CONFIG.telefone,
      whatsapp_numero: data.whatsapp_numero || DEFAULT_LANDING_CONFIG.whatsapp_numero,
      endereco: data.endereco || DEFAULT_LANDING_CONFIG.endereco,
      cep: data.cep || DEFAULT_LANDING_CONFIG.cep,
      horario_atendimento:
        data.horario_atendimento || DEFAULT_LANDING_CONFIG.horario_atendimento,
      google_maps_embed_url: sanitizeMapsEmbedUrl(data.google_maps_embed_url),
    },
    migrationMissing: false,
  }
}
