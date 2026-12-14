'use client'

import { useState } from 'react'
import { Loader2, Search } from 'lucide-react'
import { WhatsAppButton } from './WhatsAppButton'
import {
  BR_STATES,
  isMissingColumnError,
  maskCep,
  maskCpfCnpj,
  maskPhone,
  onlyDigits,
} from '@/lib/format'
import { supabaseBrowser } from '@/lib/supabase/client'

export interface ClienteRecord {
  id: string
  nome: string
  documento: string | null
  telefone: string | null
  email: string | null
  cep?: string | null
  endereco: string | null
  cidade?: string | null
  estado?: string | null
  observacoes: string | null
  arquivado_em: string | null
  created_at: string
}

export function ClienteQuickForm({
  initial,
  onSaved,
  onCancel,
  compact = false,
  submitLabel = 'Salvar cliente',
}: {
  initial?: Partial<ClienteRecord> | null
  onSaved: (cliente: ClienteRecord, missingColumns: boolean) => void
  onCancel?: () => void
  compact?: boolean
  submitLabel?: string
}) {
  const [nome, setNome] = useState(initial?.nome ?? '')
  const [documento, setDocumento] = useState(
    initial?.documento ? maskCpfCnpj(initial.documento) : ''
  )
  const [telefone, setTelefone] = useState(
    initial?.telefone ? maskPhone(initial.telefone) : ''
  )
  const [email, setEmail] = useState(initial?.email ?? '')
  const [cep, setCep] = useState(initial?.cep ? maskCep(initial.cep) : '')
  const [endereco, setEndereco] = useState(initial?.endereco ?? '')
  const [cidade, setCidade] = useState(initial?.cidade ?? '')
  const [estado, setEstado] = useState(initial?.estado ?? '')
  const [observacoes, setObservacoes] = useState(initial?.observacoes ?? '')

  const [buscandoCep, setBuscandoCep] = useState(false)
  const [cepAviso, setCepAviso] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function buscarCep(rawCep: string) {
    const digits = onlyDigits(rawCep)
    if (digits.length !== 8) return
    setBuscandoCep(true)
    setCepAviso(null)
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`)
      if (!res.ok) throw new Error('Falha ao consultar CEP')
      const data = await res.json()
      if (data.erro) {
        setCepAviso('CEP não encontrado.')
      } else {
        const logradouro = [data.logradouro, data.bairro].filter(Boolean).join(' - ')
        if (logradouro) setEndereco((prev) => prev || logradouro)
        if (data.localidade) setCidade(data.localidade)
        if (data.uf) setEstado(data.uf)
      }
    } catch {
      setCepAviso('Não foi possível consultar o CEP automaticamente.')
    } finally {
      setBuscandoCep(false)
    }
  }

  function handleCepChange(value: string) {
    const masked = maskCep(value)
    setCep(masked)
    if (onlyDigits(masked).length === 8) {
      buscarCep(masked)
    }
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (!nome.trim()) return
    setSalvando(true)
    setErro(null)

    interface ClientePayload {
      nome: string
      documento: string | null
      telefone: string | null
      email: string | null
      endereco: string | null
      observacoes: string | null
      cep?: string | null
      cidade?: string | null
      estado?: string | null
    }

    const fullPayload: ClientePayload = {
      nome: nome.trim(),
      documento: documento.trim() || null,
      telefone: telefone.trim() || null,
      email: email.trim() || null,
      cep: cep.trim() || null,
      endereco: endereco.trim() || null,
      cidade: cidade.trim() || null,
      estado: estado.trim() || null,
      observacoes: observacoes.trim() || null,
    }

    const supabase = supabaseBrowser()

    const exec = async (payload: ClientePayload) => {
      if (initial?.id) {
        return supabase.from('clientes').update(payload).eq('id', initial.id).select('*').single()
      }
      return supabase.from('clientes').insert(payload).select('*').single()
    }

    let missingCols = false
    let { data, error } = await exec(fullPayload)

    if (error && isMissingColumnError(error)) {
      missingCols = true
      const enderecoComposto = [
        fullPayload.endereco,
        [fullPayload.cidade, fullPayload.estado].filter(Boolean).join('/'),
        fullPayload.cep ? `CEP ${fullPayload.cep}` : null,
      ]
        .filter(Boolean)
        .join(' · ')

      const fallbackPayload = {
        nome: fullPayload.nome,
        documento: fullPayload.documento,
        telefone: fullPayload.telefone,
        email: fullPayload.email,
        endereco: enderecoComposto || null,
        observacoes: fullPayload.observacoes,
      }
      const retry = await exec(fallbackPayload)
      data = retry.data
      error = retry.error
    }

    setSalvando(false)
    if (error || !data) {
      setErro(error?.message ?? 'Erro ao salvar cliente.')
      return
    }

    onSaved(data as ClienteRecord, missingCols)
  }

  return (
    <form onSubmit={salvar} className="space-y-3">
      {erro && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
        >
          {erro}
        </p>
      )}

      <div
        className={`grid grid-cols-1 gap-3 ${
          compact ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        <label className="block text-xs md:col-span-2">
          <span className="font-medium text-ink dark:text-slate-200">
            Nome completo / Razão social *
          </span>
          <input
            type="text"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex: João Carlos / Auto Mecânica…"
            className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="block text-xs">
          <span className="font-medium text-ink dark:text-slate-200">CPF ou CNPJ</span>
          <input
            type="text"
            inputMode="numeric"
            value={documento}
            onChange={(e) => setDocumento(maskCpfCnpj(e.target.value))}
            placeholder="000.000.000-00"
            className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <div className="block text-xs">
          <span className="font-medium text-ink dark:text-slate-200">Celular / Telefone</span>
          <div className="mt-1 flex items-center gap-1.5">
            <input
              type="tel"
              inputMode="numeric"
              value={telefone}
              onChange={(e) => setTelefone(maskPhone(e.target.value))}
              placeholder="(00) 00000-0000"
              className="h-9 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <WhatsAppButton phone={telefone} compact />
          </div>
        </div>

        <label className="block text-xs">
          <span className="font-medium text-ink dark:text-slate-200">E-mail</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="cliente@email.com"
            className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <div className="block text-xs">
          <span className="font-medium text-ink dark:text-slate-200">CEP</span>
          <div className="mt-1 flex items-center gap-1.5">
            <input
              type="text"
              inputMode="numeric"
              value={cep}
              onChange={(e) => handleCepChange(e.target.value)}
              placeholder="00000-000"
              className="h-9 w-full rounded-lg border border-steel bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => buscarCep(cep)}
              disabled={buscandoCep || onlyDigits(cep).length !== 8}
              title="Buscar endereço pelo CEP"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-steel bg-white text-ink/70 hover:border-petrol hover:text-petrol disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {buscandoCep ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
            </button>
          </div>
          {cepAviso && (
            <span className="mt-0.5 block text-[11px] text-amber-700 dark:text-amber-400">
              {cepAviso}
            </span>
          )}
        </div>

        <label className="block text-xs md:col-span-2">
          <span className="font-medium text-ink dark:text-slate-200">
            Endereço (Rua, nº, bairro)
          </span>
          <input
            type="text"
            value={endereco}
            onChange={(e) => setEndereco(e.target.value)}
            placeholder="Rua, número e bairro"
            className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="block text-xs">
          <span className="font-medium text-ink dark:text-slate-200">Cidade</span>
          <input
            type="text"
            value={cidade}
            onChange={(e) => setCidade(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="block text-xs">
          <span className="font-medium text-ink dark:text-slate-200">Estado (UF)</span>
          <select
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-steel bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="">UF</option>
            {BR_STATES.map((uf) => (
              <option key={uf} value={uf}>
                {uf}
              </option>
            ))}
          </select>
        </label>

        {!compact && (
          <label className="block text-xs md:col-span-2 lg:col-span-3">
            <span className="font-medium text-ink dark:text-slate-200">Observações</span>
            <textarea
              rows={2}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-steel bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="h-9 rounded-lg border border-steel px-3.5 text-xs font-medium hover:bg-paper dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={salvando}
          className="h-9 rounded-lg bg-petrol px-4 text-xs font-medium text-white hover:bg-petrol-dark disabled:opacity-60"
        >
          {salvando ? 'Salvando…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
