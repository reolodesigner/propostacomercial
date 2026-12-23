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
## Status da implantação

- A Vercel está ligada ao repositório GitHub e faz deploy a cada alteração na branch `main`.
- Até configurar as variáveis do Supabase, o app mostra dados de demonstração e as alterações feitas nessa visualização não são sincronizadas nem devem ser tratadas como dados reais.
- O classificador atual é baseado em regras (palavras-chave e reconhecimento simples de valor/data/horário); ainda não usa um modelo de IA externo.
- O app não usa nem contém chave `service_role`. A chave publicável/anon do Supabase fica no frontend e só é segura com as políticas RLS do schema ativadas.

## Ativação do backend

1. Crie o projeto no Supabase Dashboard e guarde a Project URL.
2. Execute `supabase/schema.sql` completo no SQL Editor.
3. Copie a chave **Publishable** (ou anon legado) do projeto.
4. Na Vercel, em **mente-do-reolo-app → Settings → Environment Variables**, defina `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` em Preview e Production.
5. Faça um redeploy, abra o app e crie o primeiro login. Quando a conta estiver confirmada, desative novos cadastros em **Authentication → Settings → Signups** para manter só seu acesso.
6. Faça um teste de ponta a ponta: crie uma tarefa pela captura rápida, recarregue o app e confirme que ela continua lá. Teste também um evento com data/horário e um gasto com valor.

Se alguma consulta falhar com “relation does not exist”, rode o schema SQL novamente no projeto Supabase correto. Não execute o app em produção antes de conferir que o login está ativo e as políticas RLS aparecem habilitadas para todas as tabelas.

## Aplicativo Android (APK)

O projeto inclui uma casca Android via Capacitor que abre a versão web de produção em uma janela própria, mantendo o backend Supabase e a versão web existentes.

- Identificador Android: `br.com.reolo.mente`
- URL carregada pelo app: `https://mente-do-reolo-app.vercel.app`
- Para gerar o APK, execute o workflow **Build Mente do Reolo APK** em GitHub → Actions → selecione o workflow → **Run workflow**.
- Quando o workflow terminar com sucesso, baixe o artefato `mente-do-reolo-android-apk` na página da execução. O arquivo `app-debug.apk` pode ser instalado manualmente em um dispositivo Android.
- O APK é uma primeira versão instalável conectada à internet; não é um pacote offline e precisa alcançar a URL de produção para carregar o app. Alterações no site são refletidas sem reinstalar o APK.
- Para distribuição privada contínua, o APK de debug serve para testes. Uma versão assinada de release deve ser configurada antes de distribuir amplamente.
