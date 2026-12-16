# Mente do Reolo

Central pessoal em Next.js, preparada para Vercel + Supabase. O editor de propostas continua intacto na raiz do repositório.

## Stack
- Next.js 14 + React + TypeScript
- Supabase Auth para sessão
- PostgreSQL do Supabase com Row Level Security (RLS) para separar os registros por usuário
- Vercel com deploy conectado ao GitHub

## Conectar o Supabase
1. Crie um projeto em https://supabase.com/dashboard.
2. Em **SQL Editor**, execute todo o conteúdo de `supabase/schema.sql`.
3. Em **Project Settings → API** (ou **Connect**), copie a Project URL e a chave publicável/anon. Não use a `service_role` no frontend.
4. Na Vercel, abra o projeto **mente-do-reolo-app** → **Settings → Environment Variables** e crie:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   Use Preview e Production; depois faça redeploy.
5. Abra o app, crie seu login com seu e-mail e senha. Os dados serão filtrados pelas políticas RLS com `auth.uid()`.
6. Para manter o app só para você, depois de criar a sua conta, desative novos cadastros em **Authentication → Settings / Signups** no Supabase. A entrada de login continuará disponível.

## Desenvolvimento
```bash
npm install
cp .env.example .env.local
npm run dev
```

Sem as duas variáveis Supabase, a interface fica em modo demonstração local. Os registros não são enviados para a nuvem enquanto o Supabase não estiver configurado e houver sessão iniciada.

## Segurança
- O banco tem RLS nas tabelas pessoais e políticas para o dono acessar apenas os próprios registros.
- A chave `service_role` nunca deve ser exposta ao browser, ao GitHub ou em `NEXT_PUBLIC_*`.
- Não coloque senhas, tokens ou dados pessoais no repositório.
