create extension if not exists "pgcrypto";

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  kind text not null check (kind in ('tarefa', 'agenda', 'financa', 'meta', 'habito', 'diario', 'estudo', 'projeto', 'inespecifico')),
  title text not null,
  body text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  category text not null default 'Pessoal',
  priority text not null default 'Média',
  due_at timestamptz,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  category text not null default 'Pessoal',
  starts_at timestamptz not null,
  ends_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  icon text not null default 'sparkles',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid not null,
  log_date date not null default current_date,
  completed boolean not null default true,
  created_at timestamptz not null default now(),
  unique (habit_id, log_date)
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  area text not null default 'Pessoal',
  progress integer not null default 0 check (progress between 0 and 100),
  next_action text,
  target_date date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.finances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  kind text not null check (kind in ('entrada', 'saida')),
  category text not null default 'Outros',
  amount numeric(12,2) not null check (amount >= 0),
  occurred_on date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  client text,
  status text not null default 'Em andamento',
  due_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  body text not null default '',
  mood text,
  entry_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.study_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  kind text not null default 'Leitura',
  status text not null default 'Pendente',
  progress integer not null default 0 check (progress between 0 and 100),
  notes text,
  created_at timestamptz not null default now()
);
