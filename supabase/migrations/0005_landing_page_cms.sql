-- Elétrica Viçoso · CMS da Página Inicial (Landing Page institucional pública)

create table if not exists landing_page_config (
  id integer primary key default 1 check (id = 1),
  hero_titulo text not null default 'Soluções completas em materiais elétricos, construção e instalações em Espera Feliz',
  hero_subtitulo text not null default 'Desde 2010 no Centro de Espera Feliz – MG oferecendo materiais elétricos, construção em geral e suporte técnico especializado para sua obra, comércio ou residência.',
  hero_cta_texto text not null default 'Solicitar orçamento no WhatsApp',
  hero_cta_secundario_texto text not null default 'Ver serviços e produtos',
  servicos_itens jsonb not null default '[
    {
      "id": "materiais-eletricos",
      "icone": "zap",
      "titulo": "Materiais Elétricos",
      "descricao": "Fios, cabos, disjuntores, quadros de distribuição, iluminação LED, tomadas, sensores e automação residencial e comercial."
    },
    {
      "id": "materiais-construcao",
      "icone": "hammer",
      "titulo": "Materiais de Construção em Geral",
      "descricao": "Hidráulica, ferramentas elétricas e manuais, ferragens, acabamentos e itens essenciais para sua obra ou reforma."
    },
    {
      "id": "instalacao-manutencao",
      "icone": "wrench",
      "titulo": "Instalação e Manutenção Elétrica",
      "descricao": "Serviços residenciais e comerciais, montagem de quadros de comando e manutenção preventiva e corretiva com equipe especializada."
    }
  ]'::jsonb,
  ano_fundacao integer not null default 2010 check (ano_fundacao >= 1900 and ano_fundacao <= 2100),
  sobre_titulo text not null default 'Tradição e confiança desde 2010 em Espera Feliz',
  sobre_texto text not null default 'Em atividade no Centro de Espera Feliz – MG desde 2010, a Elétrica Viçoso une estoque completo em materiais elétricos e construção com atendimento próximo, orientação técnica e agilidade na entrega para residências, comércios e obras da região.',
  razao_social text not null default 'Eliabe Toledo Viçoso',
  cnpj text not null default '11.493.276/0001-75',
  telefone text not null default '(32) 3746-2264',
  whatsapp_numero text not null default '3237462264',
  endereco text not null default 'Rua José Grillo, 511 – Centro, Espera Feliz – MG',
  cep text not null default '36830-000',
  horario_atendimento text not null default 'Segunda a sexta: 07h30 às 18h00 · Sábado: 07h30 às 12h00',
  google_maps_embed_url text not null default 'https://maps.google.com/maps?q=Rua%20Jos%C3%A9%20Grillo%2C%20511%2C%20Centro%2C%20Espera%20Feliz%20-%20MG%2C%2036830-000&t=&z=16&ie=UTF8&iwloc=&output=embed',
  updated_at timestamptz not null default now()
);

insert into landing_page_config (id) values (1) on conflict (id) do nothing;

alter table landing_page_config enable row level security;

drop policy if exists "landing_leitura_publica" on landing_page_config;
create policy "landing_leitura_publica" on landing_page_config
  for select using (true);

drop policy if exists "landing_escrita_admin" on landing_page_config;
create policy "landing_escrita_admin" on landing_page_config
  for all using (has_role('admin')) with check (has_role('admin'));
