import type { WorkshopConfig } from '@/lib/config'
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  OS_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  type OsStatus,
} from '@/lib/format'

export interface OsPrintCliente {
  nome: string
  documento: string | null
  telefone: string | null
  email: string | null
  cep?: string | null
  endereco: string | null
  cidade?: string | null
  estado?: string | null
}

export interface OsPrintEquipamento {
  tipo: string
  marca: string | null
  modelo: string | null
  serie_placa: string | null
}

export interface OsPrintItem {
  id: string
  tipo: 'servico' | 'peca'
  descricao: string
  qtd: number
  preco_centavos: number
  produtos?: { nome: string; sku: string | null; unidade: string } | null
}

export interface OsPrintPagamento {
  id: string
  tipo: string
  forma_pagamento: string
  valor_centavos: number
  criado_em: string
}

const CHECKLIST_LABELS: Record<string, string> = {
  carcaca_integra: 'Carcaça íntegra',
  cabo_forca: 'Cabo / chicote',
  parafusos_completos: 'Parafusos / tampas',
  etiqueta_legivel: 'Etiqueta legível',
}

export function OsPrintSheet({
  config,
  numero,
  status,
  createdAt,
  entregueEm,
  prazo,
  garantiaDias,
  formaPagamento,
  defeito,
  checklistEntrada,
  cliente,
  equipamento,
  itens,
  pagamentos,
  subtotalCentavos,
  descontoCentavos,
  totalCentavos,
  totalPagoCentavos,
  saldoAPagar,
  showValues,
  printedAtLabel,
}: {
  config: WorkshopConfig
  numero: number
  status: OsStatus
  createdAt: string
  entregueEm: string | null
  prazo: string
  garantiaDias: number
  formaPagamento: string
  defeito: string
  checklistEntrada: Record<string, unknown> | null
  cliente: OsPrintCliente | null
  equipamento: OsPrintEquipamento | null
  itens: OsPrintItem[]
  pagamentos: OsPrintPagamento[]
  subtotalCentavos: number
  descontoCentavos: number
  totalCentavos: number
  totalPagoCentavos: number
  saldoAPagar: number
  showValues: boolean
  printedAtLabel: string
}) {
  const logoSrc = config.logo_url || '/logo-ev.png'
  const checklistEntries = checklistEntrada
    ? Object.entries(checklistEntrada).filter(([k]) => k !== 'forma_pagamento')
    : []
  const pagamentosEntrada = pagamentos.filter((p) => p.tipo === 'entrada')

  const enderecoCliente = [
    cliente?.endereco,
    [cliente?.cidade, cliente?.estado].filter(Boolean).join('/'),
    cliente?.cep ? `CEP ${cliente.cep}` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const equipamentoTexto = equipamento
    ? [equipamento.tipo, equipamento.marca, equipamento.modelo].filter(Boolean).join(' · ')
    : 'Não informado'

  return (
    <article className="hidden print:flex print:min-h-[262mm] print:w-full print:flex-col print:justify-between print:gap-2.5 print:bg-white print:text-slate-900">
      <div className="space-y-2.5">
        {/* Cabeçalho institucional + Identificação da OS */}
        <header className="flex items-stretch justify-between gap-4 border-b-2 border-slate-900 pb-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={logoSrc}
              alt={`Logo ${config.nome_oficina}`}
              referrerPolicy="no-referrer"
              className="h-12 w-12 shrink-0 rounded-lg border border-slate-300 bg-[#05070D] object-contain p-1"
            />
            <div className="min-w-0">
              <h1 className="text-base font-bold leading-tight tracking-tight text-slate-950">
                {config.nome_oficina}
              </h1>
              {config.subtitulo && (
                <p className="text-[10px] font-medium text-slate-600">{config.subtitulo}</p>
              )}
              <div className="mt-0.5 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[9.5px] text-slate-600">
                {config.cnpj_cpf && <span>CNPJ/CPF: {config.cnpj_cpf}</span>}
                {config.telefone && <span>Tel: {config.telefone}</span>}
                {config.email && <span>{config.email}</span>}
              </div>
              {config.endereco && (
                <p className="text-[9.5px] text-slate-600">{config.endereco}</p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col justify-between rounded-lg border-2 border-slate-900 bg-slate-50 px-3.5 py-2 text-right">
            <div>
              <p className="text-[8.5px] font-bold uppercase tracking-widest text-slate-500">
                Ordem de Serviço
              </p>
              <p className="font-mono text-xl font-bold leading-none tabular-nums text-slate-950">
                OS #{numero}
              </p>
            </div>
            <div className="mt-1.5 space-y-0.5 text-[9.5px] text-slate-700">
              <p>
                <span className="font-semibold text-slate-900">Situação:</span>{' '}
                {OS_STATUS_LABEL[status]}
              </p>
              <p className="font-mono tabular-nums">
                Entrada: {formatDateTime(createdAt)}
              </p>
              <p className="font-mono tabular-nums">
                Prazo: {prazo ? formatDate(prazo) : 'A combinar'}
                {entregueEm ? ` · Entregue: ${formatDate(entregueEm)}` : ''}
              </p>
            </div>
          </div>
        </header>

        {/* Cliente & Equipamento */}
        <section className="grid grid-cols-2 gap-2.5">
          <div className="rounded-md border border-slate-300 px-3 py-2">
            <h2 className="border-b border-slate-200 pb-1 text-[9px] font-bold uppercase tracking-wider text-slate-500">
              Dados do Cliente
            </h2>
            <dl className="mt-1.5 space-y-1 text-[10.5px] leading-snug">
              <div>
                <dt className="sr-only">Nome</dt>
                <dd className="text-xs font-bold text-slate-950">{cliente?.nome ?? '—'}</dd>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-slate-700">
                <span>
                  <strong className="font-semibold text-slate-900">CPF/CNPJ:</strong>{' '}
                  {cliente?.documento || '—'}
                </span>
                <span>
                  <strong className="font-semibold text-slate-900">Tel:</strong>{' '}
                  {cliente?.telefone || '—'}
                </span>
              </div>
              {cliente?.email && (
                <p className="text-slate-700">
                  <strong className="font-semibold text-slate-900">E-mail:</strong>{' '}
                  {cliente.email}
                </p>
              )}
              {enderecoCliente && (
                <p className="text-slate-700">
                  <strong className="font-semibold text-slate-900">Endereço:</strong>{' '}
                  {enderecoCliente}
                </p>
              )}
            </dl>
          </div>

          <div className="rounded-md border border-slate-300 px-3 py-2">
            <h2 className="border-b border-slate-200 pb-1 text-[9px] font-bold uppercase tracking-wider text-slate-500">
              Equipamento e Atendimento
            </h2>
            <dl className="mt-1.5 space-y-1 text-[10.5px] leading-snug">
              <p className="text-xs font-bold text-slate-950">{equipamentoTexto}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-slate-700">
                <span>
                  <strong className="font-semibold text-slate-900">Série / Placa:</strong>{' '}
                  <span className="font-mono">{equipamento?.serie_placa || '—'}</span>
                </span>
                <span>
                  <strong className="font-semibold text-slate-900">Garantia:</strong>{' '}
                  {garantiaDias} dia(s)
                </span>
              </div>
              <p className="text-slate-700">
                <strong className="font-semibold text-slate-900">Forma de pagamento:</strong>{' '}
                {PAYMENT_METHOD_LABEL[formaPagamento] ?? formaPagamento}
              </p>
              {checklistEntries.length > 0 && (
                <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 pt-0.5 text-[9.5px] text-slate-700">
                  {checklistEntries.map(([k, v]) => (
                    <span key={k} className="inline-flex items-center gap-1">
                      <span className="inline-flex h-3 w-3 items-center justify-center rounded-[2px] border border-slate-500 text-[8px] font-bold leading-none text-slate-900">
                        {v ? '✓' : ' '}
                      </span>
                      {CHECKLIST_LABELS[k] ?? k}
                    </span>
                  ))}
                </div>
              )}
            </dl>
          </div>
        </section>

        {/* Defeito Relatado / Diagnóstico Técnico */}
        <section className="rounded-md border border-slate-300 px-3 py-2">
          <h2 className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            Defeito Relatado / Laudo e Serviços Executados
          </h2>
          <p className="mt-1 whitespace-pre-line text-[10.5px] leading-snug text-slate-800">
            {defeito.trim() || 'Não informado.'}
          </p>
        </section>

        {/* Tabela de Peças e Serviços */}
        <section className="overflow-hidden rounded-md border border-slate-300">
          <table className="w-full border-collapse text-left text-[10.5px]">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100 text-[9px] font-bold uppercase tracking-wider text-slate-700">
                <th className="w-7 px-2 py-1.5 text-center">#</th>
                <th className="w-16 px-2 py-1.5">Tipo</th>
                <th className="px-2 py-1.5">Descrição da Peça ou Serviço</th>
                <th className="w-16 px-2 py-1.5 text-right">Qtd</th>
                {showValues && (
                  <>
                    <th className="w-24 px-2 py-1.5 text-right">Unitário</th>
                    <th className="w-24 px-2 py-1.5 text-right">Subtotal</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {itens.length === 0 ? (
                <tr>
                  <td
                    colSpan={showValues ? 6 : 4}
                    className="px-2 py-2.5 text-center text-[10px] text-slate-500"
                  >
                    Nenhum serviço ou peça lançado nesta Ordem de Serviço.
                  </td>
                </tr>
              ) : (
                itens.map((item, idx) => (
                  <tr key={item.id} className="even:bg-slate-50/60">
                    <td className="px-2 py-1 text-center font-mono text-[9.5px] text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="px-2 py-1 text-[10px] font-medium text-slate-700">
                      {item.tipo === 'peca' ? 'Peça' : 'Serviço'}
                    </td>
                    <td className="px-2 py-1 font-medium text-slate-900">
                      {item.descricao}
                      {item.produtos?.sku ? (
                        <span className="ml-1.5 font-mono text-[9px] font-normal text-slate-500">
                          [{item.produtos.sku}]
                        </span>
                      ) : null}
                    </td>
                    <td className="px-2 py-1 text-right font-mono tabular-nums text-slate-800">
                      {Number(item.qtd)} {item.produtos?.unidade ?? ''}
                    </td>
                    {showValues && (
                      <>
                        <td className="px-2 py-1 text-right font-mono tabular-nums text-slate-700">
                          {formatCurrency(item.preco_centavos)}
                        </td>
                        <td className="px-2 py-1 text-right font-mono font-semibold tabular-nums text-slate-950">
                          {formatCurrency(Math.round(Number(item.qtd) * item.preco_centavos))}
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        {/* Observações/Pagamentos + Totais */}
        <section className={`grid gap-2.5 ${showValues ? 'grid-cols-[1.25fr_1fr]' : 'grid-cols-1'}`}>
          <div className="flex flex-col justify-between gap-2 rounded-md border border-slate-300 px-3 py-2">
            <div>
              <h2 className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                Garantia e Observações
              </h2>
              <p className="mt-1 text-[10px] leading-snug text-slate-700">
                Prazo de garantia:{' '}
                <strong className="text-slate-900">{garantiaDias} dia(s)</strong> para os
                serviços executados a contar da entrega.
              </p>
              {config.mensagem_os && (
                <p className="mt-1 whitespace-pre-line text-[9.5px] leading-snug text-slate-600">
                  {config.mensagem_os}
                </p>
              )}
            </div>

            {showValues && pagamentosEntrada.length > 0 && (
              <div className="border-t border-slate-200 pt-1.5">
                <p className="text-[8.5px] font-bold uppercase tracking-wider text-slate-500">
                  Pagamentos registrados
                </p>
                <ul className="mt-0.5 space-y-0.5 text-[9.5px] text-slate-700">
                  {pagamentosEntrada.map((p) => (
                    <li key={p.id} className="flex justify-between gap-2">
                      <span>
                        {PAYMENT_METHOD_LABEL[p.forma_pagamento] ?? p.forma_pagamento} ·{' '}
                        {formatDate(p.criado_em)}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {formatCurrency(p.valor_centavos)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {showValues && (
            <div className="rounded-md border border-slate-300 bg-slate-50/70 px-3 py-2">
              <h2 className="border-b border-slate-200 pb-1 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                Resumo Financeiro
              </h2>
              <dl className="mt-1.5 space-y-1 text-[10.5px]">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Subtotal</dt>
                  <dd className="font-mono tabular-nums text-slate-900">
                    {formatCurrency(subtotalCentavos)}
                  </dd>
                </div>
                {descontoCentavos > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Desconto</dt>
                    <dd className="font-mono tabular-nums text-slate-900">
                      -{formatCurrency(descontoCentavos)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-300 pt-1 text-xs font-bold text-slate-950">
                  <dt>Total da OS</dt>
                  <dd className="font-mono tabular-nums">{formatCurrency(totalCentavos)}</dd>
                </div>
                <div className="flex justify-between text-slate-700">
                  <dt>Já pago / Entrada</dt>
                  <dd className="font-mono tabular-nums">
                    {formatCurrency(totalPagoCentavos)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-slate-950">
                  <dt>Saldo restante</dt>
                  <dd className="font-mono tabular-nums">
                    {saldoAPagar === 0 && totalCentavos > 0
                      ? 'Quitada (R$ 0,00)'
                      : formatCurrency(saldoAPagar)}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </section>
      </div>

      {/* Bloco de assinaturas ancorado no rodapé da página A4 */}
      <footer className="mt-auto break-inside-avoid pt-4">
        <p className="mb-6 text-center text-[9px] text-slate-500">
          Declaro estar ciente das condições do serviço, peças aplicadas, valores e garantia
          descritos nesta Ordem de Serviço.
        </p>
        <div className="grid grid-cols-2 gap-10 text-center text-[10px] text-slate-700">
          <div>
            <div className="border-t border-slate-700 pt-1 font-semibold text-slate-900">
              Assinatura do Cliente / Responsável
            </div>
            <p className="mt-0.5 text-[9px] text-slate-500">
              {cliente?.nome ?? 'Cliente'} {cliente?.documento ? `· ${cliente.documento}` : ''}
            </p>
          </div>
          <div>
            <div className="border-t border-slate-700 pt-1 font-semibold text-slate-900">
              {config.nome_oficina} — Responsável
            </div>
            <p className="mt-0.5 text-[9px] text-slate-500">
              Conferência técnica e entrega
            </p>
          </div>
        </div>
        <div className="mt-2.5 flex items-center justify-between border-t border-slate-200 pt-1 text-[8.5px] text-slate-400">
          <span>
            {config.nome_oficina} · OS #{numero}
          </span>
          <span>{printedAtLabel ? `Impresso em ${printedAtLabel}` : ''}</span>
        </div>
      </footer>
    </article>
  )
}
