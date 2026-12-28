-- Mente do Reolo — Supabase schema
-- Run this whole file in the Supabase SQL Editor once per project.
-- The app uses the public/anon key only; RLS keeps every row scoped to auth.uid().

create extension if not exists pgcrypto;

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('tarefa','agenda','financa','meta','habito','diario','estudo','projeto','inespecifico')),
  title text not null,
  body text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'Pessoal',
  priority text not null default 'Média' check (priority in ('Alta','Média','Baixa')),
  due_at timestamptz,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'Pessoal',
  starts_at timestamptz not null,
  ends_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  icon text not null default 'sparkles',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null default current_date,
  completed boolean not null default true,
  created_at timestamptz not null default now(),
  unique (habit_id, log_date)
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  area text not null default 'Pessoal',
  period text not null default 'monthly' check (period in ('weekly', 'monthly', 'semiannual', 'annual')),
  progress integer not null default 0 check (progress between 0 and 100),
  next_action text,
  target_date date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep existing installations compatible when the schema is re-run.
alter table public.goals add column if not exists period text not null default 'monthly';
alter table public.goals drop constraint if exists goals_period_check;
alter table public.goals add constraint goals_period_check
  check (period in ('weekly', 'monthly', 'semiannual', 'annual'));

create table if not exists public.finances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  kind text not null check (kind in ('entrada','saida')),
  category text not null default 'Outros',
  amount numeric(12,2) not null check (amount >= 0),
  occurred_on date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  client text,
  status text not null default 'Em andamento',
  due_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Optional project link on tasks. Existing rows remain valid and unlinked.
do $
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'projects_id_user_id_unique'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_id_user_id_unique unique (id, user_id);
  end if;
end $;

alter table public.tasks
  add column if not exists project_id uuid;

-- The composite foreign key prevents a task from linking to another user's project.
alter table public.tasks
  drop constraint if exists tasks_project_id_fkey;

do $
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tasks_project_user_fkey'
      and conrelid = 'public.tasks'::regclass
  ) then
    alter table public.tasks
      add constraint tasks_project_user_fkey
      foreign key (project_id, user_id)
      references public.projects(id, user_id)
      on delete set null (project_id);
  end if;
end $;

create index if not exists idx_tasks_user_project
  on public.tasks(user_id, project_id)
  where project_id is not null;

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  mood text,
  entry_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.study_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  kind text not null default 'Leitura',
  status text not null default 'Pendente',
  progress integer not null default 0 check (progress between 0 and 100),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  check_date date not null default current_date,
  stress_level integer not null default 3 check (stress_level between 1 and 5),
  mood text,
  mood_level integer check (mood_level between 1 and 5),
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, check_date)
);

create index if not exists idx_entries_user_created on public.entries(user_id, created_at desc);
create index if not exists idx_tasks_user_due on public.tasks(user_id, due_at);
create index if not exists idx_events_user_starts on public.events(user_id, starts_at);
create index if not exists idx_habits_user_active on public.habits(user_id, active);
create index if not exists idx_habit_logs_user_date on public.habit_logs(user_id, log_date);
create index if not exists idx_goals_user_active on public.goals(user_id, active);
create index if not exists idx_goals_user_period_active on public.goals(user_id, period, active);
create index if not exists idx_finances_user_date on public.finances(user_id, occurred_on desc);
create index if not exists idx_projects_user_updated on public.projects(user_id, updated_at desc);
create index if not exists idx_journal_user_date on public.journal_entries(user_id, entry_date desc);
create index if not exists idx_studies_user_updated on public.study_items(user_id, updated_at desc);
create index if not exists idx_checkins_user_date on public.daily_checkins(user_id, check_date desc);

-- Registros das áreas de Fitness, Nutrição e Entretenimento.
create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workout_date date not null default current_date,
  activity text not null,
  duration_minutes integer not null default 30 check (duration_minutes between 1 and 600),
  intensity text not null default 'Moderada' check (intensity in ('Leve','Moderada','Intensa')),
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists idx_workouts_user_date on public.workout_sessions(user_id, workout_date desc);

create table if not exists public.nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null default current_date,
  entry_type text not null check (entry_type in ('meal','water')),
  meal_type text not null default 'Lanche',
  description text not null default '',
  water_ml integer not null default 0 check (water_ml between 0 and 5000),
  created_at timestamptz not null default now()
);
create index if not exists idx_nutrition_user_date on public.nutrition_logs(user_id, log_date desc, created_at desc);

create table if not exists public.media_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  media_type text not null default 'Filme' check (media_type in ('Livro','Filme','Série','Música','Lugar','Outro')),
  status text not null default 'Quero conferir' check (status in ('Quero conferir','Em andamento','Concluído','Abandonado')),
  notes text,
  rating integer check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_media_user_status on public.media_items(user_id, status, created_at desc);

alter table public.workout_sessions enable row level security;
drop policy if exists "workout sessions own rows" on public.workout_sessions;
create policy "workout sessions own rows" on public.workout_sessions for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.workout_sessions to authenticated;

alter table public.nutrition_logs enable row level security;
drop policy if exists "nutrition logs own rows" on public.nutrition_logs;
create policy "nutrition logs own rows" on public.nutrition_logs for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.nutrition_logs to authenticated;

alter table public.media_items enable row level security;
drop policy if exists "media items own rows" on public.media_items;
create policy "media items own rows" on public.media_items for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.media_items to authenticated;


create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at before update on public.tasks for each row execute function public.set_updated_at();
drop trigger if exists goals_set_updated_at on public.goals;
create trigger goals_set_updated_at before update on public.goals for each row execute function public.set_updated_at();
drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at before update on public.projects for each row execute function public.set_updated_at();
drop trigger if exists study_items_set_updated_at on public.study_items;
create trigger study_items_set_updated_at before update on public.study_items for each row execute function public.set_updated_at();
drop trigger if exists media_items_set_updated_at on public.media_items;
create trigger media_items_set_updated_at before update on public.media_items for each row execute function public.set_updated_at();

-- Row Level Security: authenticated user can access only their own rows.
alter table public.entries enable row level security;
alter table public.tasks enable row level security;
alter table public.events enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.goals enable row level security;
alter table public.finances enable row level security;
alter table public.projects enable row level security;
alter table public.journal_entries enable row level security;
alter table public.study_items enable row level security;
alter table public.daily_checkins enable row level security;

drop policy if exists "entries own rows" on public.entries;
create policy "entries own rows" on public.entries for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "tasks own rows" on public.tasks;
create policy "tasks own rows" on public.tasks for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "events own rows" on public.events;
create policy "events own rows" on public.events for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "habits own rows" on public.habits;
create policy "habits own rows" on public.habits for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "habit_logs own rows" on public.habit_logs;
create policy "habit_logs own rows" on public.habit_logs for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "goals own rows" on public.goals;
create policy "goals own rows" on public.goals for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "finances own rows" on public.finances;
create policy "finances own rows" on public.finances for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "projects own rows" on public.projects;
create policy "projects own rows" on public.projects for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "journal own rows" on public.journal_entries;
create policy "journal own rows" on public.journal_entries for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "studies own rows" on public.study_items;
create policy "studies own rows" on public.study_items for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "checkins own rows" on public.daily_checkins;
create policy "checkins own rows" on public.daily_checkins for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.entries, public.tasks, public.events, public.habits, public.habit_logs, public.goals, public.finances, public.projects, public.journal_entries, public.study_items, public.daily_checkins to authenticated;


-- Integrações pessoais com o Google. Os tokens ficam cifrados no servidor.
create table if not exists public.google_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  google_email text not null,
  encrypted_tokens text not null,
  scopes text[] not null default '{}'::text[],
  spreadsheet_id text,
  spreadsheet_range text not null default 'Lançamentos!A1:Z10',
  last_sheet_sync_at timestamptz,
  last_calendar_sync_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.google_connections enable row level security;
drop policy if exists "Users manage their own Google connection" on public.google_connections;
create policy "Users manage their own Google connection"
  on public.google_connections for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.google_connections to authenticated;


-- Keep imported Google Calendar events idempotent during repeated syncs.
alter table public.events add column if not exists google_event_id text;
create unique index if not exists events_user_google_event_unique on public.events (user_id, google_event_id);


-- Expanded task workflow: context, checklist, status, and private file attachments.
alter table public.tasks
  add column if not exists description text not null default '',
  add column if not exists status text not null default 'A fazer',
  add column if not exists steps jsonb not null default '[]'::jsonb,
  add column if not exists attachments jsonb not null default '[]'::jsonb;

update public.tasks set status = 'Concluída' where completed = true and status = 'A fazer';
alter table public.tasks drop constraint if exists tasks_status_check;
alter table public.tasks add constraint tasks_status_check
  check (status = any (array['A fazer','Em andamento','Pausada','Aguardando','Bloqueada','Concluída']));

create or replace function public.sync_task_completion_status()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'Concluída' or new.completed then
      new.status := 'Concluída'; new.completed := true;
    else
      new.status := coalesce(nullif(new.status, ''), 'A fazer'); new.completed := false;
    end if;
  else
    if new.status is distinct from old.status then
      new.completed := (new.status = 'Concluída');
    elsif new.completed is distinct from old.completed then
      new.status := case when new.completed then 'Concluída' else 'A fazer' end;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists tasks_sync_completion_status on public.tasks;
create trigger tasks_sync_completion_status
before insert or update of status, completed on public.tasks
for each row execute function public.sync_task_completion_status();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('task-attachments', 'task-attachments', false, 15728640,
  array['image/*','application/pdf','text/plain','application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip'])
on conflict (id) do update set public = false, file_size_limit = 15728640, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists task_attachments_select_own on storage.objects;
create policy task_attachments_select_own on storage.objects for select to authenticated
using (bucket_id = 'task-attachments' and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.tasks t where t.id::text = (storage.foldername(name))[2] and t.user_id = auth.uid()));
drop policy if exists task_attachments_insert_own on storage.objects;
create policy task_attachments_insert_own on storage.objects for insert to authenticated
with check (bucket_id = 'task-attachments' and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.tasks t where t.id::text = (storage.foldername(name))[2] and t.user_id = auth.uid()));
drop policy if exists task_attachments_delete_own on storage.objects;
create policy task_attachments_delete_own on storage.objects for delete to authenticated
using (bucket_id = 'task-attachments' and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.tasks t where t.id::text = (storage.foldername(name))[2] and t.user_id = auth.uid()));
