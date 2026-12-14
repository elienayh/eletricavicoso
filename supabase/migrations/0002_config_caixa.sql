-- Elétrica Viçoso · configurações da oficina, convites de equipe e caixa

-- 1. Corrige trigger de histórico para gravar os_historico mesmo com RLS ativo
create or replace function log_os_status() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at = now();
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into os_historico (os_id, de, para)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status);
  end if;
  return new;
end $$;

-- 2. Configurações gerais da oficina (fonte única de verdade para nome, logo, contato e padrões)
create table if not exists configuracoes_oficina (
  id integer primary key default 1 check (id = 1),
  nome_oficina text not null default 'Elétrica Viçoso',
  subtitulo text not null default 'Gestão da oficina',
  logo_url text,
  cnpj_cpf text,
  telefone text,
  email text,
  endereco text,
  garantia_padrao_dias integer not null default 90 check (garantia_padrao_dias >= 0),
  mensagem_os text,
  updated_at timestamptz not null default now()
);

insert into configuracoes_oficina (id) values (1) on conflict (id) do nothing;

alter table configuracoes_oficina enable row level security;

drop policy if exists "config_leitura_publica" on configuracoes_oficina;
create policy "config_leitura_publica" on configuracoes_oficina
  for select using (true);

drop policy if exists "config_escrita_admin" on configuracoes_oficina;
create policy "config_escrita_admin" on configuracoes_oficina
  for all using (has_role('admin')) with check (has_role('admin'));

-- 3. Pré-cadastro de funcionários por e-mail antes do 1º login com Google
create table if not exists funcionarios_convites (
  email text primary key,
  nome text not null,
  role app_role not null default 'atendente',
  ativo boolean not null default true,
  criado_por uuid references profiles,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table funcionarios_convites enable row level security;

drop policy if exists "convites_admin" on funcionarios_convites;
create policy "convites_admin" on funcionarios_convites
  for all using (has_role('admin')) with check (has_role('admin'));

create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare
  primeiro boolean;
  convite record;
  email_norm text;
begin
  email_norm := lower(trim(coalesce(new.email, '')));
  select not exists (select 1 from profiles) into primeiro;
  select * into convite from funcionarios_convites where lower(trim(email)) = email_norm;

  insert into profiles (id, nome, email, role, ativo)
  values (
    new.id,
    coalesce(convite.nome, new.raw_user_meta_data->>'full_name', new.email),
    new.email,
    case
      when primeiro then 'admin'::app_role
      when convite.email is not null then convite.role
      else 'atendente'::app_role
    end,
    case
      when primeiro then true
      when convite.email is not null then convite.ativo
      else false
    end
  );

  if convite.email is not null then
    delete from funcionarios_convites where lower(trim(email)) = email_norm;
  end if;

  return new;
end $$;

-- 4. Movimentações financeiras (Caixa)
create table if not exists caixa_movimentos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('entrada','saida')),
  categoria text not null default 'outros',
  forma_pagamento text not null default 'pix',
  descricao text not null,
  valor_centavos integer not null check (valor_centavos > 0),
  os_id uuid references ordens_servico on delete set null,
  usuario uuid default auth.uid() references profiles,
  criado_em timestamptz not null default now()
);

alter table caixa_movimentos enable row level security;

drop policy if exists "caixa_leitura" on caixa_movimentos;
create policy "caixa_leitura" on caixa_movimentos
  for select using (is_active());

drop policy if exists "caixa_insercao" on caixa_movimentos;
create policy "caixa_insercao" on caixa_movimentos
  for insert with check (has_role('admin','atendente','caixa'));

drop policy if exists "caixa_edicao_admin" on caixa_movimentos;
create policy "caixa_edicao_admin" on caixa_movimentos
  for update using (has_role('admin')) with check (has_role('admin'));

drop policy if exists "caixa_exclusao_admin" on caixa_movimentos;
create policy "caixa_exclusao_admin" on caixa_movimentos
  for delete using (has_role('admin'));
