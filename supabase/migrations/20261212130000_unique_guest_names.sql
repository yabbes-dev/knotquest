-- Existing collisions must be resolved by the host; never merge guest histories automatically.
create unique index guests_unique_display_name on public.guests (lower(name));
drop index if exists public.guests_registered_name_key;
