create table public.evening (
  id integer primary key default 1 check (id = 1),
  phase text not null default 'arrival' check (
    phase in ('arrival', 'ceremony', 'meal', 'speeches', 'party', 'premiere')
  ),
  audio_path text,
  photo_seconds smallint not null default 7 constraint evening_photo_seconds_range check (photo_seconds between 2 and 30),
  nudge_text text,
  nudge_at timestamptz
);

insert into public.evening (id, phase) values (1, 'arrival');

create table public.guests (
  id uuid primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.submissions (
  id uuid primary key,
  guest_id uuid not null references public.guests (id),
  guest_name text not null,
  quest_id text not null,
  kind text not null check (kind in ('photo', 'video')),
  storage_path text not null,
  hidden boolean not null default false,
  prompt text,
  created_at timestamptz not null default now(),
  unique (guest_id, quest_id)
);

alter table public.evening enable row level security;
alter table public.guests enable row level security;
alter table public.submissions enable row level security;

revoke all on table public.evening from anon, authenticated;
revoke all on table public.guests from anon, authenticated;
revoke all on table public.submissions from anon, authenticated;

grant select, insert, update, delete on table public.evening to anon;
grant select, insert, update, delete on table public.guests to anon;
grant select, insert, update, delete on table public.submissions to anon;

create policy evening_server on public.evening for all to anon using (true) with check (true);
create policy guests_server on public.guests for all to anon using (true) with check (true);
create policy submissions_server on public.submissions for all to anon using (true) with check (true);

create policy knotquest_read on storage.objects for select to anon using (bucket_id = 'knotquest');
create policy knotquest_insert on storage.objects for insert to anon with check (bucket_id = 'knotquest');
create policy knotquest_update on storage.objects for update to anon using (bucket_id = 'knotquest') with check (bucket_id = 'knotquest');
create policy knotquest_delete on storage.objects for delete to anon using (bucket_id = 'knotquest');

insert into storage.buckets (id, name, public, file_size_limit)
values ('knotquest', 'knotquest', false, 20971520)
on conflict (id) do nothing;
