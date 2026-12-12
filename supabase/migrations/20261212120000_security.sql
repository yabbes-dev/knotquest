revoke all on public.evening, public.guests, public.submissions, public.push_subscriptions
  from public, anon, authenticated;

drop policy if exists evening_server on public.evening;
drop policy if exists guests_server on public.guests;
drop policy if exists submissions_server on public.submissions;
drop policy if exists push_subscriptions_server on public.push_subscriptions;
drop policy if exists knotquest_read on storage.objects;
drop policy if exists knotquest_insert on storage.objects;
drop policy if exists knotquest_update on storage.objects;
drop policy if exists knotquest_delete on storage.objects;
update storage.buckets set public = false where id = 'knotquest';

alter table public.guests add column passphrase_hash text;

create table public.request_limits (
  scope text not null,
  bucket bigint not null,
  attempts integer not null,
  primary key (scope, bucket)
);
alter table public.request_limits enable row level security;
revoke all on public.request_limits from public, anon, authenticated;

create function public.consume_request_limit(scope_key text, window_seconds integer, max_attempts integer)
returns boolean language sql set search_path = '' as $$
  insert into public.request_limits as limits (scope, bucket, attempts)
  values (scope_key, floor(extract(epoch from now()) / window_seconds)::bigint * window_seconds, 1)
  on conflict (scope, bucket) do update set attempts = least(limits.attempts + 1, max_attempts + 1)
  returning attempts <= max_attempts;
$$;
revoke all on function public.consume_request_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_request_limit(text, integer, integer) to service_role;
grant select, insert, update, delete on public.request_limits to service_role;

create table public.host_audit (
  happened_at timestamptz not null default now(),
  action text not null,
  target uuid,
  details jsonb
);
alter table public.host_audit enable row level security;
revoke all on public.host_audit from public, anon, authenticated;
grant insert, select on public.host_audit to service_role;

create function public.log_moderation() returns trigger
language plpgsql set search_path = '' as $$
begin
  if TG_OP = 'DELETE' then
    insert into public.host_audit (action, target) values ('delete_submission', OLD.id);
  elsif TG_TABLE_NAME = 'evening' then
    insert into public.host_audit (action, details)
      values ('change_photo_duration', jsonb_build_object('before', OLD.photo_seconds, 'after', NEW.photo_seconds));
  else
    insert into public.host_audit (action, target, details)
      values ('change_visibility', NEW.id, jsonb_build_object('hidden', NEW.hidden));
  end if;
  return null;
end;
$$;
revoke all on function public.log_moderation() from public, anon, authenticated;
grant execute on function public.log_moderation() to service_role;
create trigger audit_visibility after update of hidden on public.submissions
for each row when (OLD.hidden is distinct from NEW.hidden) execute function public.log_moderation();
create trigger audit_delete after delete on public.submissions
for each row execute function public.log_moderation();
create trigger audit_duration after update of photo_seconds on public.evening
for each row when (OLD.photo_seconds is distinct from NEW.photo_seconds) execute function public.log_moderation();

create unique index guests_registered_name_key on public.guests (lower(name))
where passphrase_hash is not null;

create function public.sync_guest_name() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.submissions set guest_name = NEW.name where guest_id = NEW.id;
  return null;
end;
$$;
revoke all on function public.sync_guest_name() from public, anon, authenticated;
grant execute on function public.sync_guest_name() to service_role;
create trigger sync_guest_name after update of name on public.guests
for each row when (OLD.name is distinct from NEW.name) execute function public.sync_guest_name();
