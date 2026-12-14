import type { SupabaseClient } from '@supabase/supabase-js'
import { isMissingTableError, sanitizeLogoUrl } from './format'

export interface WorkshopConfig {
  id: number
  nome_oficina: string
  subtitulo: string
  logo_url: string | null
  cnpj_cpf: string | null
  telefone: string | null
  email: string | null
  endereco: string | null
  garantia_padrao_dias: number
  mensagem_os: string | null
}

export const DEFAULT_WORKSHOP_CONFIG: WorkshopConfig = {
  id: 1,
  nome_oficina: 'Elétrica Viçoso',
  subtitulo: 'Rebobinagem de Motores e Manutenção Elétrica',
  logo_url: '/logo-ev.png',
  cnpj_cpf: null,
  telefone: null,
  email: null,
  endereco: null,
  garantia_padrao_dias: 90,
  mensagem_os: null,
}

export async function getWorkshopConfig(supabase: SupabaseClient): Promise<{
  config: WorkshopConfig
  migrationMissing: boolean
}> {
  const { data, error } = await supabase
    .from('configuracoes_oficina')
    .select('*')
    .eq('id', 1)
    .maybeSingle()

  if (error) {
    return {
      config: DEFAULT_WORKSHOP_CONFIG,
      migrationMissing: isMissingTableError(error),
    }
  }

  if (!data) {
    return {
      config: DEFAULT_WORKSHOP_CONFIG,
      migrationMissing: false,
    }
  }

  return {
    config: {
      id: data.id ?? 1,
      nome_oficina: data.nome_oficina || DEFAULT_WORKSHOP_CONFIG.nome_oficina,
      subtitulo: data.subtitulo || DEFAULT_WORKSHOP_CONFIG.subtitulo,
      logo_url: sanitizeLogoUrl(data.logo_url) ?? DEFAULT_WORKSHOP_CONFIG.logo_url,
      cnpj_cpf: data.cnpj_cpf ?? null,
      telefone: data.telefone ?? null,
      email: data.email ?? null,
      endereco: data.endereco ?? null,
      garantia_padrao_dias:
        typeof data.garantia_padrao_dias === 'number' ? data.garantia_padrao_dias : 90,
      mensagem_os: data.mensagem_os ?? null,
    },
    migrationMissing: false,
  }
}
