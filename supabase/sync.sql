-- Spent: sync between devices.
-- Paste all of this into Supabase, SQL Editor, New query, then press Run. Running it again is safe.
-- It adds one table and three functions, and touches nothing else in the project.
--
-- Each row is one person's spending, locked on their device before it's sent. The database never sees the code that opens it.
-- Nobody can read or list the table. A row can only be fetched by its id, which is made from the code.

create table if not exists public.spent_sync (
  id text primary key check (id ~ '^[0-9a-f]{64}$'),
  rev integer not null default 1,
  data text not null check (char_length(data) <= 4000000),
  updated_at timestamptz not null default now()
);
alter table public.spent_sync enable row level security; -- no policies: closed to everyone
revoke all on public.spent_sync from public, anon, authenticated;

-- The row, with its data left out when the device already has that version. No row means no such code.
create or replace function public.spent_get(p_id text, p_have integer) returns table (rev integer, data text)
language sql stable security definer set search_path = '' as $$
  select s.rev, case when s.rev = p_have then null else s.data end from public.spent_sync s where s.id = p_id;
$$;

-- Saves only when nobody else has saved since p_rev (0 starts a new one). Gives the new version, or nothing when someone was first.
create or replace function public.spent_put(p_id text, p_rev integer, p_data text) returns integer
language plpgsql security definer set search_path = '' as $$
declare r integer;
begin
  if p_rev = 0 then
    if (select count(*) from public.spent_sync) >= 20 then raise exception 'full'; end if;
    insert into public.spent_sync (id, data) values (p_id, p_data) on conflict (id) do nothing returning spent_sync.rev into r;
  else
    update public.spent_sync s set rev = s.rev + 1, data = p_data, updated_at = now() where s.id = p_id and s.rev = p_rev returning s.rev into r;
  end if;
  return r;
end $$;

create or replace function public.spent_delete(p_id text) returns void
language sql security definer set search_path = '' as $$ delete from public.spent_sync s where s.id = p_id; $$;

revoke all on function public.spent_get(text, integer), public.spent_put(text, integer, text), public.spent_delete(text) from public;
grant execute on function public.spent_get(text, integer), public.spent_put(text, integer, text), public.spent_delete(text) to anon, authenticated;
notify pgrst, 'reload schema';
