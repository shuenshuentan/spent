-- Spent: a small inbox for Apple Pay purchases, sent by a shortcut on the iPhone.
-- Paste all of this into Supabase, SQL Editor, New query, then press Run. Running it again is safe.
-- It adds two tables and five functions, and touches nothing else in the project.
--
-- A purchase waits here, readable by whoever runs this database, only until Spent collects it. Then it's deleted.
-- Nobody can read or list the tables from outside. Adding or collecting takes the inbox code, and only a scrambled form of that is kept.

create table if not exists public.spent_inboxes (id text primary key, made_at timestamptz not null default now());
create table if not exists public.spent_taps (
  id uuid primary key default gen_random_uuid(),
  inbox text not null references public.spent_inboxes (id) on delete cascade,
  at timestamptz not null default now(),
  shop text not null, amount text not null
);
create index if not exists spent_taps_inbox on public.spent_taps (inbox, at);
alter table public.spent_inboxes enable row level security; -- no policies: closed to everyone
alter table public.spent_taps enable row level security;
revoke all on public.spent_inboxes, public.spent_taps from public, anon, authenticated;

create or replace function public.spent_taps_open(code text) returns void
language plpgsql security definer set search_path = '' as $$
declare k text := encode(sha256(convert_to('spent inbox ' || code, 'UTF8')), 'hex');
begin
  if code !~ '^[A-Z0-9]{24}$' then raise exception 'bad code'; end if;
  if exists (select 1 from public.spent_inboxes i where i.id = k) then return; end if;
  if (select count(*) from public.spent_inboxes) >= 20 then raise exception 'full'; end if;
  insert into public.spent_inboxes (id) values (k) on conflict do nothing;
end $$;

-- What the shortcut calls. The answer is what it can show.
create or replace function public.spent_tap(code text, shop text default '', amount text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare k text := encode(sha256(convert_to('spent inbox ' || upper(regexp_replace(code, '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex');
begin
  if not exists (select 1 from public.spent_inboxes i where i.id = k) then return 'Spent does not know that code'; end if;
  delete from public.spent_taps t where t.inbox = k and t.at < now() - interval '90 days';
  if (select count(*) from public.spent_taps t where t.inbox = k) >= 500 then return 'The inbox is full. Open Spent'; end if;
  insert into public.spent_taps (inbox, shop, amount) values (k, left(coalesce(spent_tap.shop, ''), 120), left(coalesce(spent_tap.amount, ''), 40));
  return 'Sent to Spent';
end $$;

create or replace function public.spent_taps_get(code text) returns table (id uuid, at timestamptz, shop text, amount text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.at, t.shop, t.amount from public.spent_taps t where t.inbox = encode(sha256(convert_to('spent inbox ' || code, 'UTF8')), 'hex') order by t.at;
$$;

create or replace function public.spent_taps_done(code text, ids uuid[]) returns void
language sql security definer set search_path = '' as $$
  delete from public.spent_taps t where t.inbox = encode(sha256(convert_to('spent inbox ' || code, 'UTF8')), 'hex') and t.id = any (ids);
$$;

create or replace function public.spent_taps_close(code text) returns void
language sql security definer set search_path = '' as $$
  delete from public.spent_inboxes i where i.id = encode(sha256(convert_to('spent inbox ' || code, 'UTF8')), 'hex');
$$;

revoke all on function public.spent_taps_open(text), public.spent_tap(text, text, text), public.spent_taps_get(text), public.spent_taps_done(text, uuid[]), public.spent_taps_close(text) from public;
grant execute on function public.spent_taps_open(text), public.spent_tap(text, text, text), public.spent_taps_get(text), public.spent_taps_done(text, uuid[]), public.spent_taps_close(text) to anon, authenticated;
notify pgrst, 'reload schema';
