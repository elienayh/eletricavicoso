-- Elétrica Viçoso · base: perfis, clientes, equipamentos, OS, estoque
do $$ begin
  create type app_role as enum ('admin','atendente','caixa','mecanico');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type os_status as enum ('orcamento','aguardando_aprovacao','aprovada','em_andamento','aguardando_peca','pronta','entregue','cancelada');
exception when duplicate_object then null;
end $$;

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  nome text, email text, role app_role not null default 'atendente',
  ativo boolean not null default false, created_at timestamptz not null default now()
);

-- 1º login vira admin ativo; os demais ficam pendentes até o admin liberar
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare primeiro boolean;
begin
  select not exists (select 1 from profiles) into primeiro;
  insert into profiles (id, nome, email, role, ativo)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email), new.email,
          case when primeiro then 'admin'::app_role else 'atendente'::app_role end, primeiro);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

create or replace function is_active() returns boolean language sql stable security definer set search_path = public as
  $$ select coalesce((select ativo from profiles where id = auth.uid()), false) $$;
create or replace function has_role(variadic r app_role[]) returns boolean language sql stable security definer set search_path = public as
  $$ select coalesce((select ativo and role = any(r) from profiles where id = auth.uid()), false) $$;

create table if not exists clientes (
  id uuid primary key default gen_random_uuid(), nome text not null, documento text,
  telefone text, email text, endereco text, observacoes text,
  arquivado_em timestamptz, created_at timestamptz not null default now()
);
create table if not exists equipamentos (
  id uuid primary key default gen_random_uuid(), cliente_id uuid not null references clientes,
  tipo text not null, marca text, modelo text, serie_placa text, observacoes text,
  created_at timestamptz not null default now()
);
create table if not exists produtos (
  id uuid primary key default gen_random_uuid(), sku text unique, nome text not null,
  unidade text not null default 'un', custo_centavos integer not null default 0 check (custo_centavos >= 0),
  preco_centavos integer not null default 0 check (preco_centavos >= 0),
  estoque_minimo numeric not null default 0, ativo boolean not null default true
);
create sequence if not exists os_numero_seq;
create table if not exists ordens_servico (
  id uuid primary key default gen_random_uuid(),
  numero bigint not null unique default nextval('os_numero_seq'),
  cliente_id uuid not null references clientes, equipamento_id uuid references equipamentos,
  status os_status not null default 'orcamento', defeito_relatado text, checklist_entrada jsonb not null default '{}',
  prazo date, garantia_dias integer not null default 0, desconto_centavos integer not null default 0,
  criado_por uuid references profiles, created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(), entregue_em timestamptz
);
create table if not exists os_itens (
  id uuid primary key default gen_random_uuid(), os_id uuid not null references ordens_servico on delete cascade,
  tipo text not null check (tipo in ('servico','peca')), produto_id uuid references produtos,
  descricao text not null, qtd numeric not null check (qtd > 0), preco_centavos integer not null check (preco_centavos >= 0)
);
create table if not exists os_historico (
  id bigint generated always as identity primary key, os_id uuid not null references ordens_servico,
  de os_status, para os_status not null, usuario uuid default auth.uid(), em timestamptz not null default now()
);
create table if not exists estoque_movimentos (
  id bigint generated always as identity primary key, produto_id uuid not null references produtos,
  tipo text not null check (tipo in ('entrada','saida','ajuste')), qtd numeric not null,
  origem text, ref_id uuid, motivo text, usuario uuid default auth.uid(), em timestamptz not null default now()
);
create or replace view estoque_saldo with (security_invoker = true) as
  select p.id as produto_id, p.nome, p.estoque_minimo,
         coalesce(sum(case m.tipo when 'saida' then -m.qtd else m.qtd end), 0) as saldo
  from produtos p left join estoque_movimentos m on m.produto_id = p.id group by p.id;

create or replace function log_os_status() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into os_historico (os_id, de, para) values (new.id, case when tg_op='UPDATE' then old.status end, new.status);
  end if;
  return new;
end $$;
drop trigger if exists os_status_log on ordens_servico;
create trigger os_status_log after insert or update on ordens_servico for each row execute function log_os_status();
-- (trigger BEFORE para updated_at pode ser separado depois)

-- Entrega: baixa de estoque atômica, sem saldo negativo
create or replace function entregar_os(p_os uuid) returns void language plpgsql security definer set search_path = public as $$
declare it record; saldo numeric;
begin
  if not has_role('admin','atendente','caixa') then raise exception 'sem permissão'; end if;
  if (select status from ordens_servico where id = p_os for update) in ('entregue','cancelada') then
    raise exception 'OS já finalizada'; end if;
  for it in select * from os_itens where os_id = p_os and tipo = 'peca' and produto_id is not null loop
    perform 1 from produtos where id = it.produto_id for update;
    select saldo into saldo from estoque_saldo where produto_id = it.produto_id;
    if saldo < it.qtd then raise exception 'Estoque insuficiente: %', it.descricao; end if;
    insert into estoque_movimentos (produto_id, tipo, qtd, origem, ref_id) values (it.produto_id, 'saida', it.qtd, 'os', p_os);
  end loop;
  update ordens_servico set status = 'entregue', entregue_em = now() where id = p_os;
end $$;

-- RLS em tudo
do $$ declare t text; begin
  foreach t in array array['profiles','clientes','equipamentos','produtos','ordens_servico','os_itens','os_historico','estoque_movimentos'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "leitura" on %I', t);
    execute format('create policy "leitura" on %I for select using (is_active())', t);
  end loop;
  foreach t in array array['clientes','equipamentos','produtos','ordens_servico','os_itens'] loop
    execute format('drop policy if exists "escrita" on %I', t);
    execute format('create policy "escrita" on %I for all using (has_role(''admin'',''atendente'')) with check (has_role(''admin'',''atendente''))', t);
  end loop;
end $$;
drop policy if exists "mecanico_status" on ordens_servico;
create policy "mecanico_status" on ordens_servico for update using (has_role('mecanico')) with check (has_role('mecanico'));
drop policy if exists "mov_insert" on estoque_movimentos;
create policy "mov_insert" on estoque_movimentos for insert with check (has_role('admin','atendente','caixa'));
drop policy if exists "perfil_proprio" on profiles;
create policy "perfil_proprio" on profiles for select using (id = auth.uid());
drop policy if exists "perfil_admin" on profiles;
create policy "perfil_admin" on profiles for all using (has_role('admin')) with check (has_role('admin'));
