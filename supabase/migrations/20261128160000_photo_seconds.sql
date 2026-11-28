alter table public.evening
  add column if not exists photo_seconds smallint not null default 7;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'evening_photo_seconds_range'
      and conrelid = 'public.evening'::regclass
  ) then
    alter table public.evening
      add constraint evening_photo_seconds_range
      check (photo_seconds between 2 and 30);
  end if;
end $$;
