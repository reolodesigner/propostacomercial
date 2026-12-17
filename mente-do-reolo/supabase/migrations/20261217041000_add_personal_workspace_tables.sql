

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
drop trigger if exists media_items_set_updated_at on public.media_items;
create trigger media_items_set_updated_at before update on public.media_items for each row execute function public.set_updated_at();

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
