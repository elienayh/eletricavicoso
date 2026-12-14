'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Hammer,
  Lightbulb,
  Lock,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Plug,
  Send,
  Settings,
  ShieldCheck,
  Wrench,
  X,
  Zap,
} from 'lucide-react'
import bancadaTestesImg from '@/assets/images/bancada_testes_motor_1797190250854.jpg'
import estatorCobreImg from '@/assets/images/estator_cobre_detalhe_1797190251265.jpg'
import heroEletricaImg from '@/assets/images/hero_eletrica_vicoso_1797189675501.jpg'
import heroRebobinagemImg from '@/assets/images/hero_rebobinagem_motor_1797190249521.jpg'
import motoresBombasImg from '@/assets/images/motores_bombas_oficina_1797190249862.jpg'
import sobreInstalacaoImg from '@/assets/images/sobre_instalacao_eletrica_1797189675491.jpg'
import { PWAInstallButton } from '@/components/PWAInstallButton'
import { WorkshopBrand } from '@/components/WorkshopBrand'
import { getWhatsAppUrl, onlyDigits } from '@/lib/format'
import type { LandingPageConfig, LandingServiceIcon } from '@/lib/landing'

function renderServiceIcon(icone: LandingServiceIcon) {
  const props = { size: 21, strokeWidth: 2, 'aria-hidden': true as const }
  switch (icone) {
    case 'hammer':
      return <Hammer {...props} />
    case 'wrench':
      return <Wrench {...props} />
    case 'lightbulb':
      return <Lightbulb {...props} />
    case 'plug':
      return <Plug {...props} />
    case 'shield':
      return <ShieldCheck {...props} />
    case 'building':
      return <Building2 {...props} />
    case 'settings':
      return <Settings {...props} />
    case 'zap':
    default:
      return <Zap {...props} />
  }
}

const EQUIPAMENTOS_ATENDIDOS = [
  'Motores Elétricos Monofásicos e Trifásicos',
  'Motores de Indução (Gaiola de Esquilo)',
  'Bombas d’Água Centrífugas e Submersas',
  'Alternadores, Geradores e Motobombas',
  'Compressores de Ar e Lavadoras de Alta Pressão',
  'Ferramentas Elétricas Profissionais',
  'Quadros de Comando, Chaves e Partidas',
  'Recuperação de Eixos, Tampas e Mancais',
]

const DIFERENCIAIS_QUALIDADE = [
  {
    titulo: 'Fios de Cobre Eletrolítico de 1ª Linha',
    detalhe:
      'Utilizamos fios esmaltados de alta pureza e bitola exata de projeto para garantir rendimento elétrico e menor aquecimento.',
  },
  {
    titulo: 'Isolantes Térmicos Classe F e H',
    detalhe:
      'Papel isolante, espaguetes e amarrações dimensionados para suportar picos térmicos e umidade severa em operação contínua.',
  },
  {
    titulo: 'Impregnação em Verniz e Secagem',
    detalhe:
      'Aplicação de verniz isolante de alta rigidez dielétrica que protege as bobinas contra vibração mecânica, poeira e oxidação.',
  },
  {
    titulo: 'Aferição Técnica em Bancada',
    detalhe:
      'Cada motor ou bomba passa por medição de resistência de isolamento, equilíbrio de corrente entre fases e teste funcional antes da entrega.',
  },
]

const ETAPAS_PROCESSO = [
  {
    numero: '01',
    titulo: 'Diagnóstico Inicial',
    descricao:
      'Inspeção visual, testes elétricos de bobinas e análise mecânica de rolamentos, eixo e carcaça na entrada da oficina.',
  },
  {
    numero: '02',
    titulo: 'Desmontagem e Orçamento',
    descricao:
      'Levantamento completo de dados de placa, contagem de espiras e envio de orçamento transparente antes de executar o serviço.',
  },
  {
    numero: '03',
    titulo: 'Rebobinagem e Recuperação',
    descricao:
      'Substituição de bobinas com cobre de primeira linha, troca de rolamentos e retentores e recuperação de mancais quando necessário.',
  },
  {
    numero: '04',
    titulo: 'Impregnação e Testes',
    descricao:
      'Envernizamento isolante, remontagem calibrada, pintura protetiva e verificação de amperagem, rotação e ruído em bancada.',
  },
  {
    numero: '05',
    titulo: 'Entrega com Garantia',
    descricao:
      'Equipamento liberado pronto para voltar à operação, acompanhado de nota técnica e garantia de serviço.',
  },
]

const SETORES_ATENDIDOS = [
  {
    titulo: 'Agroindústria e Laticínios',
    detalhe: 'Motores de resfriadores, ordenhadeiras, bombas de transferência e sistemas contínuos.',
  },
  {
    titulo: 'Cafeicultura e Beneficiamento',
    detalhe: 'Secadores, descascadores, ventiladores industriais, elevadores de grãos e painéis de partida.',
  },
  {
    titulo: 'Indústria e Serralherias',
    detalhe: 'Motores trifásicos de bancada, compressores, serras, politrizes e linhas de produção.',
  },
  {
    titulo: 'Condomínios e Saneamento',
    detalhe: 'Bombas de recalque, submersas, pressurizadores e quadros de automação de reservatórios.',
  },
  {
    titulo: 'Comércio e Refrigeração',
    detalhe: 'Motores de câmaras frias, exaustores, bombas auxiliares e suporte em componentes elétricos.',
  },
  {
    titulo: 'Obras e Instalações Rurais',
    detalhe: 'Dimensionamento de cabos, disjuntores, contatores, relés e reposição imediata no balcão.',
  },
]

const TRABALHOS_REALIZADOS = [
  {
    imagem: estatorCobreImg.src,
    alt: 'Estator de motor elétrico rebobinado com fio de cobre e isolação Classe F',
    categoria: 'Rebobinagem Técnica',
    titulo: 'Rebobinagem Completa de Estatores',
    resumo:
      'Levantamento de dados originais, isolação com filme térmico de alta resistência e bobinamento com cobre eletrolítico.',
  },
  {
    imagem: motoresBombasImg.src,
    alt: 'Motores elétricos trifásicos e bombas centrífugas recuperados e testados na oficina',
    categoria: 'Motores e Bombas',
    titulo: 'Revisão Geral de Motores e Bombas',
    resumo:
      'Troca de rolamentos, selo mecânico, recuperação de eixo, pintura industrial e teste hidráulico e elétrico em bancada.',
  },
  {
    imagem: heroEletricaImg.src,
    alt: 'Balcão de atendimento e estoque de materiais elétricos da Elétrica Viçoso',
    categoria: 'Balcão e Peças',
    titulo: 'Componentes e Materiais Elétricos',
    resumo:
      'Pronta entrega em fios, cabos, disjuntores, contatores, capacitores e peças para montagem de comandos.',
  },
]

const FAQ_ITENS = [
  {
    pergunta: 'Motor elétrico queimado tem conserto ou compensa mais comprar um novo?',
    resposta:
      'Na maioria dos casos, a rebobinagem técnica devolve ao motor a eficiência original com economia expressiva em relação à compra de um equipamento novo, especialmente em motores industriais, bombas e carcaças especiais. Avaliamos sempre a integridade do pacote de chapas e do eixo antes de recomendar o reparo.',
  },
  {
    pergunta: 'Qual a diferença entre manutenção preventiva e corretiva em motores?',
    resposta:
      'A preventiva é programada antes da falha: inclui limpeza, troca de rolamentos e retentores, medição de isolamento e reaperto de conexões para evitar queima inesperada. A corretiva atua após a parada do equipamento, recuperando bobinas, eixos, tampas ou componentes danificados.',
  },
  {
    pergunta: 'Quais materiais são utilizados na rebobinagem da Elétrica Viçoso?',
    resposta:
      'Trabalhamos exclusivamente com fios de cobre eletrolítico esmaltado de primeira linha, isolantes térmicos Classe F/H e verniz isolante de alta rigidez dielétrica, mantendo as especificações originais de fábrica do motor.',
  },
  {
    pergunta: 'Vocês testam os equipamentos antes da entrega e oferecem garantia?',
    resposta:
      'Sim. Todos os motores e bombas recuperados passam por inspeção elétrica e mecânica em bancada (verificação de isolamento, corrente em vazio e ruído de rolamentos) antes da liberação ao cliente, contando com garantia técnica de serviço.',
  },
  {
    pergunta: 'Como funciona o envio de orçamento pelo WhatsApp ou balcão?',
    resposta:
      'Você pode trazer o equipamento diretamente à nossa oficina no Centro de Espera Feliz ou enviar fotos da etiqueta/placa de identificação pelo WhatsApp para receber uma orientação inicial ágil e agendar o diagnóstico.',
  },
]

export function LandingPageClient({
  nomeOficina,
  logoUrl,
  landing,
  isAuthenticated,
}: {
  nomeOficina: string
  logoUrl: string | null
  landing: LandingPageConfig
  isAuthenticated: boolean
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [faqAberta, setFaqAberta] = useState<number | null>(0)

  const [orcNome, setOrcNome] = useState('')
  const [orcEquipamento, setOrcEquipamento] = useState('Rebobinagem de Motor Elétrico')
  const [orcDetalhes, setOrcDetalhes] = useState('')
  const [orcErro, setOrcErro] = useState<string | null>(null)
  const [orcEnviado, setOrcEnviado] = useState(false)

  const whatsappUrl =
    getWhatsAppUrl(landing.whatsapp_numero || landing.telefone) ?? 'https://wa.me/553237462264'
  const telDigits = onlyDigits(landing.telefone)
  const telHref = telDigits ? `tel:+55${telDigits}` : undefined
  const sistemaHref = isAuthenticated ? '/painel' : '/login'
  const anoAtual = new Date().getFullYear()
  const anosMercado = Math.max(1, anoAtual - landing.ano_fundacao)

  const navLinks = [
    { href: '#inicio', label: 'Início' },
    { href: '#servicos', label: 'Serviços' },
    { href: '#processo', label: 'Processo' },
    { href: '#sobre', label: 'Sobre' },
    { href: '#contato', label: 'Contato' },
  ]

  function enviarOrcamentoWhatsApp(e: React.FormEvent) {
    e.preventDefault()
    setOrcErro(null)
    setOrcEnviado(false)

    const nomeTrim = orcNome.trim()
    const detalhesTrim = orcDetalhes.trim()
    if (!nomeTrim) {
      setOrcErro('Informe seu nome ou o nome da empresa para agilizar o atendimento.')
      return
    }
    if (!detalhesTrim) {
      setOrcErro('Descreva brevemente o equipamento, potência (CV) ou o serviço desejado.')
      return
    }

    const texto = [
      `Olá, equipe ${nomeOficina}!`,
      `Meu nome é *${nomeTrim}*.`,
      `Interesse: *${orcEquipamento}*`,
      `Detalhes: ${detalhesTrim}`,
    ].join('\n')

    setOrcEnviado(true)
    const link = `${whatsappUrl}?text=${encodeURIComponent(texto)}`
    window.open(link, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="min-h-dvh bg-[#F4F6F9] text-[#0F172A] dark:bg-[#0B1120] dark:text-slate-100">
      {/* 1. Cabeçalho Fixo — Contrato 3 Zonas */}
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6">
          <a
            href="#inicio"
            className="shrink-0 whitespace-nowrap focus-visible:rounded-md"
          >
            <WorkshopBrand nome={nomeOficina} logoUrl={logoUrl} />
          </a>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Navegação principal">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="shrink-0 whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-[#0284C7] hover:underline hover:underline-offset-4 dark:text-slate-300 dark:hover:text-sky-400"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-4 shrink-0 md:flex">
            <Link
              href={sistemaHref}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap transition-colors hover:text-[#0284C7] dark:text-slate-300 dark:hover:text-sky-400"
            >
              <Lock size={13} aria-hidden="true" />
              Área Restrita
            </Link>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#0284C7] px-4 text-xs font-semibold text-white whitespace-nowrap shadow-xs transition hover:bg-[#1D4ED8]"
            >
              <MessageCircle size={15} aria-hidden="true" />
              Orçamento
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label={mobileNavOpen ? 'Fechar navegação' : 'Abrir navegação'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 md:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {mobileNavOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-slate-800 dark:bg-slate-900">
            <nav className="flex flex-col gap-1.5" aria-label="Menu mobile">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-200 pt-3 sm:grid-cols-2 dark:border-slate-800">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#0284C7] px-4 text-sm font-semibold text-white"
              >
                <MessageCircle size={16} aria-hidden="true" />
                Solicitar Orçamento
              </a>
              <Link
                href={sistemaHref}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Lock size={15} aria-hidden="true" />
                Área Restrita
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* 2. Hero Section + Barra de Autoridade */}
        <section
          id="inicio"
          className="border-b border-slate-200 bg-white py-12 sm:py-16 lg:py-20 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="grid items-stretch gap-10 lg:grid-cols-12">
              <div className="flex flex-col justify-center space-y-6 lg:col-span-6">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-[#0284C7] dark:text-sky-400">
                    Espera Feliz – MG
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Desde {landing.ano_fundacao}</span>
                  <span aria-hidden="true">·</span>
                  <span>Motores Elétricos, Bombas e Materiais</span>
                </div>

                <h1
                  className="text-balance font-bold tracking-tight text-[#0F172A] dark:text-white"
                  style={{ fontSize: 'clamp(2rem, 3.6vw, 3.25rem)', lineHeight: 1.12 }}
                >
                  {landing.hero_titulo}
                </h1>

                <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
                  {landing.hero_subtitulo}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-[#0284C7] px-6 text-sm font-semibold text-white whitespace-nowrap shadow-sm transition hover:bg-[#1D4ED8]"
                  >
                    <MessageCircle size={18} aria-hidden="true" />
                    {landing.hero_cta_texto}
                  </a>

                  <a
                    href="#servicos"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-[#0F172A] whitespace-nowrap transition hover:border-[#0284C7] hover:text-[#0284C7] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-sky-400"
                  >
                    {landing.hero_cta_secundario_texto}
                    <ArrowRight size={16} aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 shadow-sm dark:border-slate-800">
                  <img
                    src={heroRebobinagemImg.src}
                    alt="Estator rebobinado com cobre eletrolítico e motor elétrico trifásico recuperado na bancada da Elétrica Viçoso"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent"
                  />
                  <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white">
                    <span className="font-semibold">
                      {nomeOficina} · Rebobinagem e Bancada Técnica
                    </span>
                    <span className="font-mono text-amber-300">Espera Feliz – MG</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Faixa de Métricas de Autoridade (abaixo do Hero Split) */}
            <dl className="mt-10 grid grid-cols-1 gap-6 border-t border-slate-200 pt-8 sm:grid-cols-3 dark:border-slate-800">
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Experiência de Mercado
                </dt>
                <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F172A] dark:text-white">
                  +{anosMercado} anos
                </dd>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Atendimento contínuo desde {landing.ano_fundacao} em Espera Feliz e região.
                </p>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Controle de Qualidade
                </dt>
                <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0284C7] dark:text-sky-400">
                  100% Testados
                </dd>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Testes de isolamento, corrente elétrica e rotação em bancada antes da entrega.
                </p>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Padrão de Materiais
                </dt>
                <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F172A] dark:text-white">
                  Classe F / H
                </dd>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Fios de cobre eletrolítico de 1ª linha e verniz isolante de alta rigidez dielétrica.
                </p>
              </div>
            </dl>
          </div>
        </section>

        {/* 3. Nossos Serviços & Equipamentos Atendidos */}
        <section id="servicos" className="py-16 sm:py-20">
          <div className="mx-auto max-w-[1200px] space-y-12 px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                  Especialidades da Oficina
                </p>
                <h2 className="text-balance text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
                  Soluções completas em rebobinagem, manutenção e componentes elétricos
                </h2>
              </div>
              <a
                href="#orcamento"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-[#0F172A] whitespace-nowrap shadow-xs transition hover:border-[#0284C7] hover:text-[#0284C7] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                Solicitar avaliação técnica
                <ArrowRight size={14} aria-hidden="true" />
              </a>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-12">
              {landing.servicos_itens.map((servico, idx) => {
                const spanClass =
                  landing.servicos_itens.length === 4
                    ? idx === 0 || idx === 3
                      ? 'lg:col-span-7'
                      : 'lg:col-span-5'
                    : landing.servicos_itens.length === 3
                    ? 'lg:col-span-4'
                    : idx === 0
                    ? 'lg:col-span-8'
                    : 'lg:col-span-4'

                return (
                  <article
                    key={servico.id}
                    className={`flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-[#0284C7]/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-500/60 ${spanClass}`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-4">
                        <span className="font-mono text-xs font-semibold tabular-nums text-slate-400 dark:text-slate-500">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#0284C7] ring-1 ring-sky-200/70 dark:bg-sky-500/15 dark:text-sky-400 dark:ring-sky-500/30">
                          {renderServiceIcon(servico.icone)}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-lg font-semibold text-[#0F172A] dark:text-white">
                          {servico.titulo}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                          {servico.descricao}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
                      <a
                        href={`${whatsappUrl}?text=${encodeURIComponent(
                          `Olá! Gostaria de um orçamento sobre: ${servico.titulo}.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-400"
                      >
                        Solicitar orçamento
                        <ArrowRight size={14} aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                )
              })}
            </div>

            {/* Equipamentos Atendidos */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
                <div>
                  <p className="text-xs font-semibold text-[#F59E0B]">Linhas de Atendimento</p>
                  <h3 className="mt-1 text-xl font-bold text-[#0F172A] dark:text-white">
                    Equipamentos e sistemas que recuperamos na oficina
                  </h3>
                </div>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F59E0B] px-4 text-xs font-semibold text-slate-950 whitespace-nowrap shadow-xs transition hover:bg-amber-400"
                >
                  <MessageCircle size={15} aria-hidden="true" />
                  Consultar meu equipamento
                </a>
              </div>

              <ul className="mt-6 grid grid-cols-1 gap-x-8 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {EQUIPAMENTOS_ATENDIDOS.map((item, idx) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 border-b border-slate-100 pb-3 text-sm text-slate-700 last:border-b-0 sm:border-b-0 sm:pb-0 dark:border-slate-800 dark:text-slate-200"
                  >
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#0284C7] pt-0.5 dark:text-sky-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-medium">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 4. Qualidade que Gera Confiança & Processo em 5 Etapas */}
        <section
          id="processo"
          className="border-y border-slate-200 bg-white py-16 sm:py-20 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mx-auto max-w-[1200px] space-y-14 px-4 sm:px-6">
            <div className="grid items-stretch gap-10 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-6">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                    Qualidade que Gera Confiança
                  </p>
                  <h2 className="text-balance text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
                    Cada detalhe técnico para reduzir paradas e prolongar a vida útil do motor
                  </h2>
                </div>

                <div className="divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {DIFERENCIAIS_QUALIDADE.map((item) => (
                    <div key={item.titulo} className="py-4">
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-white">
                        <CheckCircle2
                          size={16}
                          className="shrink-0 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                        {item.titulo}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.detalhe}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm dark:border-slate-800">
                  <img
                    src={bancadaTestesImg.src}
                    alt="Técnico realizando medições de isolamento e corrente em motor elétrico na bancada de testes"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent"
                  />
                  <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white">
                    <span className="font-semibold">Aferição com multímetro e megômetro em bancada</span>
                    <span className="font-mono text-amber-300">Teste antes da entrega</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Fluxo de Trabalho em 5 Etapas */}
            <div className="space-y-6 border-t border-slate-200 pt-12 dark:border-slate-800">
              <div className="max-w-2xl space-y-1.5">
                <p className="text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                  Como Trabalhamos
                </p>
                <h3 className="text-balance text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl dark:text-white">
                  Processo transparente da entrada do equipamento à entrega
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
                {ETAPAS_PROCESSO.map((etapa) => (
                  <div
                    key={etapa.numero}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F4F6F9]/60 p-5 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div>
                      <span className="font-mono text-lg font-bold tabular-nums text-[#0284C7] dark:text-sky-400">
                        {etapa.numero}
                      </span>
                      <h4 className="mt-2 text-sm font-semibold text-[#0F172A] dark:text-white">
                        {etapa.titulo}
                      </h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {etapa.descricao}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 5. Trabalhos Realizados & Setores Atendidos */}
        <section id="resultados" className="py-16 sm:py-20">
          <div className="mx-auto max-w-[1200px] space-y-14 px-4 sm:px-6">
            <div className="space-y-6">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                  Na Prática
                </p>
                <h2 className="text-balance text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
                  Trabalhos realizados e estrutura de atendimento
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {TRABALHOS_REALIZADOS.map((trabalho) => (
                  <article
                    key={trabalho.titulo}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-slate-900">
                      <img
                        src={trabalho.imagem}
                        alt={trabalho.alt}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                      />
                    </div>
                    <div className="p-5">
                      <p className="text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                        {trabalho.categoria}
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-[#0F172A] dark:text-white">
                        {trabalho.titulo}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {trabalho.resumo}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {/* Setores Atendidos */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
              <div className="max-w-2xl space-y-1.5 border-b border-slate-200 pb-5 dark:border-slate-800">
                <p className="text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                  Setores Atendidos
                </p>
                <h3 className="text-xl font-bold text-[#0F172A] dark:text-white">
                  Atendemos produtores rurais, indústrias, comércios e condomínios
                </h3>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {SETORES_ATENDIDOS.map((setor) => (
                  <div key={setor.titulo} className="space-y-1.5">
                    <h4 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                      {setor.titulo}
                    </h4>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {setor.detalhe}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 6. Sobre a Empresa + Missão, Visão e Valores */}
        <section
          id="sobre"
          className="border-y border-slate-200 bg-white py-16 sm:py-20 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mx-auto max-w-[1200px] space-y-12 px-4 sm:px-6">
            <div className="grid items-stretch gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="relative h-full min-h-[280px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm dark:border-slate-800">
                  <img
                    src={sobreInstalacaoImg.src}
                    alt="Profissional técnica realizando diagnóstico em quadro de distribuição e comando elétrico"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>

              <div className="flex flex-col justify-center space-y-6 lg:col-span-7">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                    Quem Somos
                  </p>
                  <h2 className="text-balance text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
                    {landing.sobre_titulo}
                  </h2>
                </div>

                <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  {landing.sobre_texto}
                </p>

                <dl className="grid grid-cols-1 gap-5 border-t border-slate-200 pt-6 sm:grid-cols-3 dark:border-slate-800">
                  <div>
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Fundação
                    </dt>
                    <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F172A] dark:text-white">
                      {landing.ano_fundacao}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Sede da Oficina
                    </dt>
                    <dd className="mt-1 text-base font-semibold text-[#0F172A] dark:text-white">
                      Centro · Espera Feliz
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Estrutura
                    </dt>
                    <dd className="mt-1 text-base font-semibold text-[#0F172A] dark:text-white">
                      Oficina &amp; Balcão Técnico
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Missão, Visão e Valores */}
            <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-10 md:grid-cols-3 dark:border-slate-800">
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#0284C7] dark:text-sky-400">
                  Nossa Missão
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Restaurar e manter motores elétricos, bombas e instalações com precisão técnica, materiais de primeira linha e cumprimento rigoroso de prazos.
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#0284C7] dark:text-sky-400">
                  Nossa Visão
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Ser referência regional na Zona da Mata Mineira e Caparaó em rebobinagem industrial e atendimento técnico eletromecânico.
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#0284C7] dark:text-sky-400">
                  Nossos Valores
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Transparência no orçamento, respeito ao equipamento do cliente, segurança elétrica em cada etapa e garantia real sobre os serviços entregues.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Perguntas Frequentes (FAQ) */}
        <section id="faq" className="py-16 sm:py-20">
          <div className="mx-auto max-w-[900px] space-y-8 px-4 sm:px-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                Dúvidas Frequentes
              </p>
              <h2 className="text-balance text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
                Perguntas comuns sobre rebobinagem e manutenção
              </h2>
            </div>

            <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {FAQ_ITENS.map((item, idx) => {
                const aberta = faqAberta === idx
                return (
                  <div key={item.pergunta}>
                    <button
                      type="button"
                      aria-expanded={aberta}
                      onClick={() => setFaqAberta(aberta ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <span className="text-sm font-semibold text-[#0F172A] sm:text-base dark:text-white">
                        {item.pergunta}
                      </span>
                      <ChevronDown
                        size={18}
                        aria-hidden="true"
                        className={`shrink-0 text-slate-400 transition-transform duration-150 ${
                          aberta ? 'rotate-180 text-[#0284C7]' : ''
                        }`}
                      />
                    </button>
                    {aberta && (
                      <div className="px-6 pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.resposta}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* 8. Orçamento Rápido, Localização e Contato */}
        <section
          id="contato"
          className="border-t border-slate-200 bg-white py-16 sm:py-20 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mx-auto max-w-[1200px] space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                Orçamento e Localização
              </p>
              <h2 className="text-balance text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
                Solicite um orçamento ou visite nossa oficina no Centro de Espera Feliz
              </h2>
            </div>

            {/* Formulário de Orçamento Direto + Informações da Loja */}
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
              <form
                id="orcamento"
                onSubmit={enviarOrcamentoWhatsApp}
                noValidate
                className="flex flex-col justify-between space-y-5 rounded-2xl border border-slate-200 bg-[#F4F6F9]/60 p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">
                      Enviar solicitação de orçamento
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Preencha os dados abaixo para abrir a conversa já preenchida no WhatsApp da oficina.
                    </p>
                  </div>

                  {orcErro && (
                    <p
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
                    >
                      {orcErro}
                    </p>
                  )}

                  {orcEnviado && (
                    <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200">
                      Solicitação preparada! Caso o WhatsApp não tenha aberto automaticamente, utilize o botão direto ao lado.
                    </p>
                  )}

                  <label className="block text-xs">
                    <span className="font-semibold text-[#0F172A] dark:text-slate-200">
                      Seu nome ou empresa *
                    </span>
                    <input
                      type="text"
                      value={orcNome}
                      onChange={(e) => setOrcNome(e.target.value)}
                      placeholder="Ex: Fazenda Boa Vista / João Carlos"
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>

                  <label className="block text-xs">
                    <span className="font-semibold text-[#0F172A] dark:text-slate-200">
                      Serviço ou equipamento
                    </span>
                    <select
                      value={orcEquipamento}
                      onChange={(e) => setOrcEquipamento(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="Rebobinagem de Motor Elétrico">
                        Rebobinagem de Motor Elétrico
                      </option>
                      <option value="Manutenção de Bomba d'Água / Submersa">
                        Manutenção de Bomba d&apos;Água / Submersa
                      </option>
                      <option value="Manutenção Preventiva / Corretiva">
                        Manutenção Preventiva / Corretiva
                      </option>
                      <option value="Painel Elétrico / Quadro de Comando">
                        Painel Elétrico / Quadro de Comando
                      </option>
                      <option value="Materiais Elétricos e Peças">
                        Materiais Elétricos e Peças
                      </option>
                    </select>
                  </label>

                  <label className="block text-xs">
                    <span className="font-semibold text-[#0F172A] dark:text-slate-200">
                      Detalhes (potência CV, voltagem, sintoma) *
                    </span>
                    <textarea
                      rows={3}
                      value={orcDetalhes}
                      onChange={(e) => setOrcDetalhes(e.target.value)}
                      placeholder="Ex: Motor trifásico 5 CV 220/380V parou de partir, precisa avaliar bobina e rolamentos."
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 text-sm font-semibold text-white whitespace-nowrap shadow-xs transition hover:bg-[#1D4ED8]"
                >
                  <Send size={15} aria-hidden="true" />
                  Enviar orçamento via WhatsApp
                </button>
              </form>

              {/* Informações + Google Maps */}
              <div className="grid grid-cols-1 gap-6 lg:col-span-7">
                <div className="grid grid-cols-1 gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-[#0284C7] dark:bg-sky-500/15 dark:text-sky-400">
                      <MapPin size={17} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Endereço
                      </p>
                      <p className="mt-0.5 text-xs font-semibold leading-relaxed text-[#0F172A] dark:text-white">
                        {landing.endereco}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        CEP {landing.cep}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                      <Phone size={17} aria-hidden="true" />
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Telefone e WhatsApp
                      </p>
                      <p className="font-mono text-sm font-bold tabular-nums text-[#0F172A] dark:text-white">
                        {landing.telefone}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                        >
                          WhatsApp
                        </a>
                        {telHref && (
                          <>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                              ·
                            </span>
                            <a
                              href={telHref}
                              className="text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-400"
                            >
                              Ligar
                            </a>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                      <Clock size={17} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Horário
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#0F172A] dark:text-slate-200">
                        {landing.horario_atendimento}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="min-h-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <iframe
                    title={`Mapa de localização — ${nomeOficina}`}
                    src={landing.google_maps_embed_url}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full min-h-[310px] w-full border-0"
                    allowFullScreen
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 9. Rodapé Institucional */}
      <footer className="border-t border-slate-800 bg-[#0F172A] py-12 text-slate-300">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="space-y-3 md:col-span-5">
              <WorkshopBrand nome={nomeOficina} logoUrl={logoUrl} dark />
              <p className="text-sm text-slate-400">
                Razão Social: <strong className="text-slate-200">{landing.razao_social}</strong>
              </p>
              <p className="font-mono text-xs text-slate-400 tabular-nums">
                CNPJ: {landing.cnpj}
              </p>
              <div className="pt-1">
                <PWAInstallButton variant="footer" />
              </div>
            </div>

            <div className="space-y-2 text-sm md:col-span-4">
              <p className="font-semibold text-white">Contato e Endereço</p>
              <p className="text-slate-400">{landing.endereco}</p>
              <p className="font-mono text-xs text-slate-400">CEP {landing.cep}</p>
              <p className="pt-1">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-sm font-medium text-sky-400 hover:underline"
                >
                  {landing.telefone}
                </a>
              </p>
            </div>

            <div className="space-y-2 text-sm md:col-span-3">
              <p className="font-semibold text-white">Navegação</p>
              <ul className="space-y-1.5 text-slate-400">
                {navLinks.map((item) => (
                  <li key={item.href}>
                    <a href={item.href} className="transition hover:text-white">
                      {item.label}
                    </a>
                  </li>
                ))}
                <li>
                  <a href="#faq" className="transition hover:text-white">
                    Dúvidas Frequentes
                  </a>
                </li>
                <li className="pt-1">
                  <Link
                    href={sistemaHref}
                    className="inline-flex items-center gap-1.5 font-medium text-amber-400 hover:underline"
                  >
                    <Lock size={13} aria-hidden="true" />
                    Acesso ao Sistema Interno
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-500">
            <p>
              © {anoAtual} {nomeOficina} · {landing.razao_social}. Todos os direitos reservados.
            </p>
            <p>Espera Feliz – MG</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
