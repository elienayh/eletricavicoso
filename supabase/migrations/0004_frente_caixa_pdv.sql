-- Elétrica Viçoso · Frente de Caixa (PDV): sessões de caixa, venda rápida atômica e permissões operacionais de balcão

-- 1. Controle de status do caixa (Aberto / Fechado)
create table if not exists caixa_sessoes (
  id uuid primary key default gen_random_uuid(),
  status text not null check (status in ('aberto', 'fechado')),
  operador_id uuid default auth.uid() references profiles,
  aberto_em timestamptz not null default now(),
  fechado_em timestamptz,
  observacao text
);

alter table caixa_sessoes enable row level security;

drop policy if exists "caixa_sessoes_leitura" on caixa_sessoes;
create policy "caixa_sessoes_leitura" on caixa_sessoes
  for select using (is_active());

drop policy if exists "caixa_sessoes_escrita" on caixa_sessoes;
create policy "caixa_sessoes_escrita" on caixa_sessoes
  for all using (has_role('admin','atendente','caixa','mecanico'))
  with check (has_role('admin','atendente','caixa','mecanico'));

-- 2. Permissões operacionais de balcão (F2, F3, F4, F5) para perfis ativos de atendimento/caixa/técnico
drop policy if exists "escrita" on clientes;
create policy "escrita" on clientes
  for all using (has_role('admin','atendente','caixa','mecanico'))
  with check (has_role('admin','atendente','caixa','mecanico'));

drop policy if exists "escrita" on equipamentos;
create policy "escrita" on equipamentos
  for all using (has_role('admin','atendente','caixa','mecanico'))
  with check (has_role('admin','atendente','caixa','mecanico'));

drop policy if exists "escrita" on ordens_servico;
create policy "escrita" on ordens_servico
  for all using (has_role('admin','atendente','caixa','mecanico'))
  with check (has_role('admin','atendente','caixa','mecanico'));

drop policy if exists "escrita" on os_itens;
create policy "escrita" on os_itens
  for all using (has_role('admin','atendente','caixa','mecanico'))
  with check (has_role('admin','atendente','caixa','mecanico'));

drop policy if exists "mov_insert" on estoque_movimentos;
create policy "mov_insert" on estoque_movimentos
  for insert with check (has_role('admin','atendente','caixa','mecanico'));

drop policy if exists "caixa_insercao" on caixa_movimentos;
create policy "caixa_insercao" on caixa_movimentos
  for insert with check (has_role('admin','atendente','caixa','mecanico'));

-- 3. Entrega de OS acessível ao time operacional de balcão
create or replace function entregar_os(p_os uuid) returns void language plpgsql security definer set search_path = public as $$
declare it record; saldo numeric;
begin
  if not has_role('admin','atendente','caixa','mecanico') then raise exception 'sem permissão'; end if;
  if (select status from ordens_servico where id = p_os for update) in ('entregue','cancelada') then
    raise exception 'OS já finalizada'; end if;
  for it in select * from os_itens where os_id = p_os and tipo = 'peca' and produto_id is not null loop
    perform 1 from produtos where id = it.produto_id for update;
    select estoque_saldo.saldo into saldo from estoque_saldo where produto_id = it.produto_id;
    if coalesce(saldo, 0) < it.qtd then raise exception 'Estoque insuficiente: %', it.descricao; end if;
    insert into estoque_movimentos (produto_id, tipo, qtd, origem, ref_id) values (it.produto_id, 'saida', it.qtd, 'os', p_os);
  end loop;
  update ordens_servico set status = 'entregue', entregue_em = now() where id = p_os;
end $$;

-- 4. Venda rápida de balcão atômica: valida saldo, baixa estoque e registra pagamento no caixa
create or replace function registrar_venda_balcao(
  p_itens jsonb,
  p_forma_pagamento text,
  p_desconto_centavos integer default 0,
  p_cliente_nome text default null
) returns integer language plpgsql security definer set search_path = public as $$
declare
  item jsonb;
  v_prod_id uuid;
  v_qtd numeric;
  v_preco integer;
  v_nome text;
  v_saldo numeric;
  v_bruto integer := 0;
  v_total integer := 0;
  v_resumo text := '';
  v_count integer := 0;
begin
  if not has_role('admin','atendente','caixa','mecanico') then
    raise exception 'sem permissão';
  end if;

  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'Adicione ao menos uma peça para concluir a venda.';
  end if;

  for item in select * from jsonb_array_elements(p_itens) loop
    v_prod_id := (item->>'produto_id')::uuid;
    v_qtd := (item->>'qtd')::numeric;

    if v_prod_id is null or v_qtd is null or v_qtd <= 0 then
      raise exception 'Item de venda inválido.';
    end if;

    select nome, preco_centavos into v_nome, v_preco
    from produtos
    where id = v_prod_id and ativo = true
    for update;

    if not found then
      raise exception 'Produto não encontrado ou inativo.';
    end if;

    select saldo into v_saldo from estoque_saldo where produto_id = v_prod_id;
    if coalesce(v_saldo, 0) < v_qtd then
      raise exception 'Estoque insuficiente para % (disponível: %)', v_nome, coalesce(v_saldo, 0);
    end if;

    insert into estoque_movimentos (produto_id, tipo, qtd, origem, motivo)
    values (
      v_prod_id,
      'saida',
      v_qtd,
      'balcao',
      coalesce(nullif(trim(p_cliente_nome), ''), 'Venda rápida balcão')
    );

    v_bruto := v_bruto + round(v_qtd * v_preco)::integer;
    v_count := v_count + 1;
    if v_count <= 3 then
      v_resumo := v_resumo || case when v_resumo <> '' then ', ' else '' end || v_qtd::text || 'x ' || v_nome;
    end if;
  end loop;

  if v_count > 3 then
    v_resumo := v_resumo || ' (+' || (v_count - 3)::text || ' itens)';
  end if;

  v_total := greatest(0, v_bruto - greatest(0, coalesce(p_desconto_centavos, 0)));

  if v_total > 0 then
    insert into caixa_movimentos (tipo, categoria, forma_pagamento, descricao, valor_centavos, os_id)
    values (
      'entrada',
      'venda',
      coalesce(nullif(trim(p_forma_pagamento), ''), 'pix'),
      'Venda balcão: ' || v_resumo || case when nullif(trim(p_cliente_nome), '') is not null then ' — ' || trim(p_cliente_nome) else '' end,
      v_total,
      null
    );
  end if;

  return v_total;
end $$;
