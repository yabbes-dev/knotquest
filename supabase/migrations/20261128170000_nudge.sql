alter table public.evening add column if not exists nudge_text text;
alter table public.evening add column if not exists nudge_at timestamptz;
