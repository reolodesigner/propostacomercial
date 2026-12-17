alter table public.goals
  add column if not exists period text not null default 'monthly';

alter table public.goals
  drop constraint if exists goals_period_check;

alter table public.goals
  add constraint goals_period_check
  check (period in ('weekly', 'monthly', 'semiannual', 'annual'));

create index if not exists idx_goals_user_period_active
  on public.goals (user_id, period, active);
