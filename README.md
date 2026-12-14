# Elétrica Viçoso — base do sistema

## 1. Projeto
```bash
npx create-next-app@latest eletrica-vicoso --ts --tailwind --app --src-dir --eslint
cd eletrica-vicoso
npm i @supabase/supabase-js @supabase/ssr lucide-react
```
Copie as pastas `src/` e `supabase/` deste pacote por cima do projeto (sobrescreve layout, globals.css e page).

## 2. Supabase
1. Crie **dois projetos** (dev e prod), região São Paulo.
2. SQL Editor → rode em ordem: `0001_base.sql`, `0002_config_caixa.sql`, `0003_os_clientes_campos.sql` e `0004_frente_caixa_pdv.sql` (pasta `supabase/migrations/`).
3. Authentication → Providers → Google: crie o Client ID no Google Cloud Console (URI de redirecionamento = a URL de callback mostrada no Supabase).
4. Authentication → URL Configuration: Site URL = domínio da Vercel; Redirect URLs = `https://SEU-DOMINIO/auth/callback` e `http://localhost:3000/auth/callback`.
5. O **primeiro** login com Google vira administrador. Faça-o você mesmo antes de divulgar o link.

## 3. Variáveis (.env.local e Vercel)
```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```
Nunca coloque a `service_role` no front-end.

## 4. Vercel
Importe o repositório, defina as variáveis acima e use a região gru1 (São Paulo).
