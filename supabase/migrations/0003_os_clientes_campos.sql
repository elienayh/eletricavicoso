-- Elétrica Viçoso · campos de endereço completo em clientes e forma de pagamento em ordens_servico

alter table clientes
  add column if not exists cep text,
  add column if not exists cidade text,
  add column if not exists estado text;

alter table ordens_servico
  add column if not exists forma_pagamento text;
