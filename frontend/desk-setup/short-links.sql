-- Veltix Desk: short payment links (veltix.in/p/<code>)
-- Supabase → SQL Editor → New query → paste ALL of this → Run. Safe to run again.
-- Run it AFTER esign.sql (it uses vx_short_code and esign_team from there).
--
-- Before: the whole payment request (amount, UPI ID, names) was packed into a long
-- link. Now the desk saves it here and the link carries only a short code.
-- Only logged-in team members can create one, and only to a UPI ID you have
-- approved/saved in the desk, so nobody outside can make a fake Veltix payment link.

create table if not exists public.pay_links (
  code        text primary key,
  created_by  uuid references auth.users(id) on delete set null,
  data        jsonb not null,
  created_at  timestamptz not null default now()
);
alter table public.pay_links enable row level security;
revoke all on public.pay_links from public, anon, authenticated;
grant select on public.pay_links to authenticated;
drop policy if exists "team reads own pay links" on public.pay_links;
create policy "team reads own pay links" on public.pay_links
  for select to authenticated using (created_by = auth.uid() and public.esign_team());

-- Is this UPI ID one the desk allows? (saved in Settings, or approved by the owner)
create or replace function public.pay_upi_allowed(p_upi text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare u text := lower(trim(coalesce(p_upi,''))); ok boolean := false; checked boolean := false;
begin
  if u !~ '^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$' then return false; end if;
  if to_regclass('public.approved_upi') is not null then
    checked := true;
    execute 'select exists(select 1 from public.approved_upi where upi = $1)' into ok using u;
    if ok then return true; end if;
  end if;
  if to_regprocedure('public.desk_allowed_upi()') is not null then
    checked := true;
    execute 'select exists(select 1 from public.desk_allowed_upi() x where x = $1)' into ok using u;
    if ok then return true; end if;
  end if;
  return not checked;  -- no UPI lock set up at all: any valid UPI ID
end $$;

create or replace function public.pay_link_create(p_data jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare c text; amt numeric;
begin
  if auth.uid() is null or not public.esign_team() then raise exception 'pay:not_allowed'; end if;
  begin amt := (p_data->>'amt')::numeric; exception when others then raise exception 'pay:amount'; end;
  if amt is null or amt <= 0 or amt > 10000000 then raise exception 'pay:amount'; end if;
  if not public.pay_upi_allowed(p_data->>'upi') then raise exception 'pay:upi'; end if;
  if length(p_data::text) > 4000 then raise exception 'pay:too_big'; end if;

  -- the same request made again gets the same link
  select code into c from public.pay_links where created_by = auth.uid() and data = p_data limit 1;
  if c is not null then return c; end if;

  for i in 1..5 loop
    c := public.vx_short_code(8);
    begin
      insert into public.pay_links (code, created_by, data) values (c, auth.uid(), p_data);
      return c;
    exception when unique_violation then
      -- try another code
    end;
  end loop;
  raise exception 'pay:retry';
end $$;

-- The payment page (client, no login) reads one link by its code
create or replace function public.pay_link_get(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select data from public.pay_links
   where p_code ~ '^[A-Za-z0-9]{6,16}$' and code = p_code
$$;

revoke all on function public.pay_upi_allowed(text) from public, anon, authenticated;
revoke all on function public.pay_link_create(jsonb) from public, anon, authenticated;
revoke all on function public.pay_link_get(text) from public, anon, authenticated;
grant execute on function public.pay_link_create(jsonb) to authenticated;
grant execute on function public.pay_link_get(text) to anon, authenticated;
