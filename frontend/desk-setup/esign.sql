-- Veltix Desk: online agreement signing (e-sign)
-- Supabase → SQL Editor → New query → paste ALL of this → Run (once). Safe to run again.
-- Run it AFTER supabase-setup.sql (it needs the deals table).
--
-- What it adds
--   • sign_requests: one row per signing link you send. Holds a frozen copy of the
--     agreement (exactly what the client saw), its SHA-256 fingerprint, and the proof
--     of signing: name, email, drawn/typed signature, time, IP address and device.
--   • A signed agreement can never be edited or deleted from the desk. Deleting the
--     deal keeps the signed record.
--   • Clients never log in. They open veltix.in/s/<secret code> and can only
--     read and sign that one agreement, through the functions below.
--
-- Team emails allowed to send signing links: keep this list the same as
-- adminEmails in public/desk/config.js.

create extension if not exists pgcrypto with schema extensions;

-- Short random codes for links (veltix.in/s/<code>, veltix.in/p/<code>).
-- No look-alike letters (0/O, 1/l/I). 12 characters ≈ 70 bits: impossible to guess.
create or replace function public.vx_short_code(n int) returns text
language plpgsql volatile set search_path = public, extensions as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  b bytea := extensions.gen_random_bytes(n);
  s text := '';
begin
  for i in 0..n-1 loop
    s := s || substr(chars, (get_byte(b, i) % length(chars)) + 1, 1);
  end loop;
  return s;
end $$;

-- A signing link code: new short ones, or the long ones sent before
create or replace function public.esign_token_ok(t text) returns boolean
language sql immutable as $$ select coalesce(t ~ '^([0-9a-f]{48}|[A-Za-z0-9]{12})$', false) $$;

create or replace function public.esign_team() returns boolean
language sql stable security definer set search_path = public as $$
  select lower(coalesce(auth.jwt()->>'email', '')) = any (array[
    'veltixagency@gmail.com',
    'pinkibehera671@gmail.com',
    'sipu@os.in',
    'soumya.rbehera007@gmail.com'
  ])
$$;

-- 1. The table -------------------------------------------------------------
create table if not exists public.sign_requests (
  id            uuid primary key default gen_random_uuid(),
  token         text not null unique,
  deal_id       uuid references public.deals(id) on delete set null,
  created_by    uuid references auth.users(id) on delete set null,
  status        text not null default 'sent'
                check (status in ('sent','viewed','changes','declined','signed','void')),
  agreement_no  text not null,
  client_name   text,
  snapshot      jsonb not null,            -- frozen agreement + parties, exactly as sent
  doc_hash      text not null,             -- SHA-256 of snapshot->>'html'
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null default now() + interval '30 days',
  viewed_at     timestamptz,
  view_ip       text,
  responded_at  timestamptz,
  response_note text,
  signed_at     timestamptz,
  signer_name   text,
  signer_email  text,
  signature     text,                      -- PNG data URL of the client's signature
  signed_ip     text,
  signed_ua     text,
  consent_text  text
);
create index if not exists sign_requests_deal on public.sign_requests (deal_id, created_at desc);

alter table public.sign_requests enable row level security;
revoke all on public.sign_requests from public, anon, authenticated;
grant select on public.sign_requests to authenticated;   -- reading only; all changes go through the functions

drop policy if exists "team reads own sign requests" on public.sign_requests;
create policy "team reads own sign requests" on public.sign_requests
  for select to authenticated
  using (created_by = auth.uid() and public.esign_team());

-- 2. Helpers -----------------------------------------------------------------
-- The visitor's IP address, from the headers Supabase passes to the database.
create or replace function public.esign_ip() returns text
language plpgsql stable as $$
declare h json;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    return null;
  end;
  if h is null then return null; end if;
  return nullif(trim(split_part(coalesce(h->>'cf-connecting-ip', h->>'x-forwarded-for', h->>'x-real-ip', ''), ',', 1)), '');
end $$;

-- What the signing page is allowed to see about one request.
create or replace function public.esign_payload(r public.sign_requests) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'state', case when r.status in ('sent','viewed','changes') and r.expires_at < now() then 'expired' else r.status end,
    'id', r.id,
    'agreement_no', r.agreement_no,
    'snapshot', r.snapshot,
    'doc_hash', r.doc_hash,
    'created_at', r.created_at,
    'expires_at', r.expires_at,
    'viewed_at', r.viewed_at,
    'responded_at', r.responded_at,
    'response_note', r.response_note,
    'signed_at', r.signed_at,
    'signer_name', r.signer_name,
    'signer_email', r.signer_email,
    'signature', r.signature,
    'signed_ip', r.signed_ip,
    'signed_ua', r.signed_ua,
    'consent_text', r.consent_text
  )
$$;

-- 3. Desk (logged-in team): create and cancel links ---------------------------
create or replace function public.esign_create(p_deal uuid, p_snapshot jsonb)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  html text := p_snapshot->>'html';
  ag   text := nullif(trim(p_snapshot->>'agreement_no'), '');
  r    public.sign_requests;
begin
  if auth.uid() is null or not public.esign_team() then
    raise exception 'esign:not_allowed';
  end if;
  if not exists (select 1 from public.deals d where d.id = p_deal and d.owner = auth.uid()) then
    raise exception 'esign:no_deal';
  end if;
  if html is null or length(html) < 200 or length(html) > 400000 or ag is null then
    raise exception 'esign:bad_snapshot';
  end if;

  -- an older link for this deal that wasn't signed stops working
  update public.sign_requests set status = 'void'
   where deal_id = p_deal and status in ('sent','viewed','changes');

  insert into public.sign_requests (token, deal_id, created_by, status, agreement_no, client_name, snapshot, doc_hash)
  values (
    public.vx_short_code(12),
    p_deal, auth.uid(), 'sent', left(ag, 60), left(p_snapshot#>>'{client,name}', 120), p_snapshot,
    encode(extensions.digest(convert_to(html, 'UTF8'), 'sha256'), 'hex')
  )
  returning * into r;

  return jsonb_build_object('id', r.id, 'token', r.token, 'expires_at', r.expires_at, 'doc_hash', r.doc_hash);
end $$;

create or replace function public.esign_void(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.esign_team() then raise exception 'esign:not_allowed'; end if;
  update public.sign_requests set status = 'void'
   where id = p_id and created_by = auth.uid() and status in ('sent','viewed','changes');
  if not found then raise exception 'esign:closed'; end if;
end $$;

-- 4. Signing page (client, no login): read, sign, decline -----------------------
create or replace function public.esign_get(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.sign_requests;
begin
  if not public.esign_token_ok(p_token) then return jsonb_build_object('state','invalid'); end if;
  select * into r from public.sign_requests where token = p_token;
  if not found then return jsonb_build_object('state','invalid'); end if;
  if r.status = 'void' then
    return jsonb_build_object('state','void','agreement_no',r.agreement_no,'agency',r.snapshot->'agency');
  end if;
  if r.status = 'sent' and r.expires_at >= now() then
    update public.sign_requests set status = 'viewed', viewed_at = now(), view_ip = public.esign_ip()
     where id = r.id returning * into r;
  end if;
  return public.esign_payload(r);
end $$;

create or replace function public.esign_sign(
  p_token text, p_name text, p_email text, p_signature text, p_hash text, p_consent boolean, p_ua text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r public.sign_requests;
  consent constant text := 'I have read this agreement, I agree to its terms, and I agree to sign it electronically. My electronic signature is as binding as my handwritten signature.';
begin
  if not public.esign_token_ok(p_token) then raise exception 'esign:invalid'; end if;
  select * into r from public.sign_requests where token = p_token for update;
  if not found then raise exception 'esign:invalid'; end if;
  if r.status not in ('sent','viewed','changes') then raise exception 'esign:closed'; end if;
  if r.expires_at < now() then raise exception 'esign:expired'; end if;
  if p_consent is not true then raise exception 'esign:consent'; end if;
  if length(trim(coalesce(p_name,''))) < 2 or length(p_name) > 120 then raise exception 'esign:name'; end if;
  if coalesce(p_email,'') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(p_email) > 200 then raise exception 'esign:email'; end if;
  if p_signature is null or p_signature not like 'data:image/png;base64,%'
     or length(p_signature) < 300 or length(p_signature) > 600000 then raise exception 'esign:signature'; end if;
  if p_hash is distinct from r.doc_hash then raise exception 'esign:changed'; end if;

  update public.sign_requests set
    status = 'signed', signed_at = now(),
    signer_name = trim(p_name), signer_email = lower(trim(p_email)),
    signature = p_signature, signed_ip = public.esign_ip(), signed_ua = left(coalesce(p_ua,''), 400),
    consent_text = consent,
    viewed_at = coalesce(viewed_at, now())
  where id = r.id returning * into r;
  return public.esign_payload(r);
end $$;

create or replace function public.esign_respond(p_token text, p_kind text, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.sign_requests;
begin
  if not public.esign_token_ok(p_token) then raise exception 'esign:invalid'; end if;
  if p_kind not in ('changes','declined') then raise exception 'esign:kind'; end if;
  if length(trim(coalesce(p_note,''))) < 3 or length(p_note) > 2000 then raise exception 'esign:note'; end if;
  select * into r from public.sign_requests where token = p_token for update;
  if not found then raise exception 'esign:invalid'; end if;
  if r.status not in ('sent','viewed','changes') then raise exception 'esign:closed'; end if;
  if r.expires_at < now() then raise exception 'esign:expired'; end if;
  update public.sign_requests set status = p_kind, responded_at = now(), response_note = trim(p_note)
   where id = r.id returning * into r;
  return public.esign_payload(r);
end $$;

-- 5. Who may call what ---------------------------------------------------------
revoke all on function public.vx_short_code(int)               from public, anon, authenticated;
revoke all on function public.esign_token_ok(text)             from public, anon, authenticated;
revoke all on function public.esign_team()                     from public, anon, authenticated;
revoke all on function public.esign_ip()                       from public, anon, authenticated;
revoke all on function public.esign_payload(public.sign_requests) from public, anon, authenticated;
revoke all on function public.esign_create(uuid, jsonb)        from public, anon, authenticated;
revoke all on function public.esign_void(uuid)                 from public, anon, authenticated;
revoke all on function public.esign_get(text)                  from public, anon, authenticated;
revoke all on function public.esign_sign(text,text,text,text,text,boolean,text) from public, anon, authenticated;
revoke all on function public.esign_respond(text,text,text)    from public, anon, authenticated;

grant execute on function public.esign_team()                  to authenticated;
grant execute on function public.esign_create(uuid, jsonb)     to authenticated;
grant execute on function public.esign_void(uuid)              to authenticated;
grant execute on function public.esign_get(text)               to anon, authenticated;
grant execute on function public.esign_sign(text,text,text,text,text,boolean,text) to anon, authenticated;
grant execute on function public.esign_respond(text,text,text) to anon, authenticated;
