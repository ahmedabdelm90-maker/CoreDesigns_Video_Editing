-- NASAQ — Phase 0: security revision of the organizations foundation (0006). ADDITIVE; works on a clean install AND on a database where 0006 is already applied.
-- Prerequisites (checked below): 0002 (platform_super_admins), 0003 (profiles), 0006 (organizations, organization_members, audit_log).
-- 0006 is NOT rewritten: this file only replaces/tightens what 0006 created. Re-runnable (idempotent). Nothing is dropped except 0006 policies/grants it replaces.
-- Principles: platform permissions != organization permissions; platform admins never read tenant business data; every sensitive change goes through a function; least privilege by default.

do $$ begin
  if to_regclass('public.organizations') is null or to_regclass('public.organization_members') is null or to_regclass('public.audit_log') is null then
    raise exception 'apply 0006 first'; end if;
  if to_regclass('public.platform_super_admins') is null then raise exception 'apply 0002 first (platform_super_admins is the single platform-admin authority)'; end if;
  if to_regclass('public.profiles') is null then raise exception 'apply 0003 first'; end if;
end $$;

-- ───────── 1. Single platform-administrator authority = platform_super_admins ─────────
-- (profiles.role stays as a plain label but grants NO power. Existing 0006-era super admins are carried over once so nobody loses access.)
-- (Created first so the one-time carry-over below can be recorded.)
create table if not exists schema_migrations_manual (name text primary key, applied_at timestamptz not null default now(), note text);
alter table schema_migrations_manual enable row level security;       -- no policies: service role / SQL editor only
revoke all on schema_migrations_manual from anon, authenticated;
grant select, insert, update on schema_migrations_manual to service_role;
do $$ begin
  -- ONE-TIME carry-over: only on the first run of 0007, never on a re-run (a later re-run must not promote anyone).
  if not exists (select 1 from schema_migrations_manual where name = '0007_org_security_revision') then
    insert into platform_super_admins (user_id) select id from profiles where role = 'super_admin' on conflict do nothing;
  end if;
end $$;
comment on column profiles.role is 'LABEL ONLY. Not an authorization source. Platform admins = platform_super_admins (0002/0007).';
revoke all on platform_super_admins from anon, authenticated;       -- managed only by the project owner via SQL Editor / service role
create or replace function is_platform_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_super_admins s where s.user_id = auth.uid()) $$;

-- ───────── 2. Conventions helpers ─────────
create or replace function set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
alter table organizations add column if not exists updated_at timestamptz not null default now();
alter table organization_members add column if not exists updated_at timestamptz not null default now();
drop trigger if exists organizations_updated_at on organizations;
create trigger organizations_updated_at before update on organizations for each row execute function set_updated_at();
drop trigger if exists organization_members_updated_at on organization_members;
create trigger organization_members_updated_at before update on organization_members for each row execute function set_updated_at();


-- ───────── 3. Audit: internal writer, immutability, narrower platform visibility ─────────
create or replace function write_audit(p_org uuid, p_action text, p_type text, p_target text, p_details jsonb default null) returns void
language sql security definer set search_path = public as $$
  insert into audit_log (org_id, actor_id, action, target_type, target_id, details) values (p_org, auth.uid(), p_action, p_type, p_target, p_details) $$;
revoke execute on function write_audit(uuid, text, text, text, jsonb) from public, anon, authenticated;

create or replace function audit_log_immutable() returns trigger language plpgsql as $$
begin
  -- Only allowed change: the FK "on delete set null" clearing org_id / actor_id. Everything else (and every delete) is refused.
  if tg_op = 'UPDATE' and new.id = old.id and new.action = old.action and new.target_type is not distinct from old.target_type
     and new.target_id is not distinct from old.target_id and new.details is not distinct from old.details and new.created_at = old.created_at
     and (new.org_id is not distinct from old.org_id or new.org_id is null) and (new.actor_id is not distinct from old.actor_id or new.actor_id is null) then
    return new;
  end if;
  raise exception 'audit_immutable' using errcode = 'P0001';
end $$;
drop trigger if exists audit_log_no_change on audit_log;
create trigger audit_log_no_change before update or delete on audit_log for each row execute function audit_log_immutable();
revoke update, delete, truncate on audit_log from service_role;

-- Platform admins see ONLY platform/org-lifecycle entries (rule: those never carry business content in `details`). Org owners/admins see their org.
drop policy if exists audit_select on audit_log;
create policy audit_select on audit_log for select using (
  (org_id is not null and has_org_role(org_id, array['owner','admin']))
  or (is_platform_admin() and (action like 'org.%' or action like 'platform.%')));

create or replace function audit_member_changes() returns trigger language plpgsql security definer set search_path = public as $$
declare v_org uuid := coalesce(new.org_id, old.org_id);
begin
  if not exists (select 1 from organizations where id = v_org) then return coalesce(new, old); end if;     -- org is being deleted (cascade)
  if tg_op = 'INSERT' then perform write_audit(v_org, 'member.add', 'member', new.user_id::text, jsonb_build_object('role', new.role, 'status', new.status));
  elsif tg_op = 'DELETE' then perform write_audit(v_org, 'member.remove', 'member', old.user_id::text, jsonb_build_object('role', old.role));
  else
    if new.role is distinct from old.role then perform write_audit(v_org, 'member.role_change', 'member', new.user_id::text, jsonb_build_object('from', old.role, 'to', new.role)); end if;
    if new.status is distinct from old.status then perform write_audit(v_org, 'member.status_change', 'member', new.user_id::text, jsonb_build_object('from', old.status, 'to', new.status)); end if;
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists organization_members_audit on organization_members;
create trigger organization_members_audit after insert or update or delete on organization_members for each row execute function audit_member_changes();

-- ───────── 4. Immutable identity / ownership fields ─────────
create or replace function protect_member_identity() returns trigger language plpgsql as $$
begin
  if new.id is distinct from old.id or new.org_id is distinct from old.org_id or new.user_id is distinct from old.user_id or new.created_at is distinct from old.created_at then
    raise exception 'immutable_field' using errcode = 'P0001'; end if;
  return new;
end $$;
drop trigger if exists organization_members_identity on organization_members;
create trigger organization_members_identity before update on organization_members for each row execute function protect_member_identity();

create or replace function protect_org_identity() returns trigger language plpgsql as $$
begin
  -- created_by may only become NULL (FK "on delete set null" when the creator account is deleted).
  if new.id is distinct from old.id or new.created_at is distinct from old.created_at or (new.created_by is distinct from old.created_by and new.created_by is not null) then
    raise exception 'immutable_field' using errcode = 'P0001'; end if;
  return new;
end $$;
drop trigger if exists organizations_identity on organizations;
create trigger organizations_identity before update on organizations for each row execute function protect_org_identity();

-- Last-owner protection, now race-safe: the organisation row is locked first, so two owners leaving/demoting at the same moment are serialized
-- (the 0006 version could leave an organisation without any owner under concurrency — found by the real-PostgreSQL test in tests-pg/).
create or replace function protect_last_owner() returns trigger language plpgsql security definer set search_path = public as $$
declare v_org uuid := coalesce(old.org_id, new.org_id);
begin
  if old.role = 'owner' and old.status = 'active' and (tg_op = 'DELETE' or new.role <> 'owner' or new.status <> 'active') then
    perform 1 from organizations where id = v_org for update;                       -- serialize per organisation
    if not found then return coalesce(new, old); end if;                            -- org itself is being deleted (cascade)
    if not exists (select 1 from organization_members where org_id = v_org and role = 'owner' and status = 'active' and id <> old.id) then
      raise exception 'last_owner' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end $$;

-- ───────── 5. Least privilege on organizations / members ─────────
revoke update on organizations from authenticated;
grant update (name) on organizations to authenticated;                                 -- status only via platform_set_org_status()
revoke insert, update on organization_members from authenticated;
grant update (role, job_title, status) on organization_members to authenticated;      -- no direct insert: members join via invitation / create_organization

drop policy if exists mem_insert on organization_members;                               -- unauthorized membership creation is no longer possible
drop policy if exists mem_update on organization_members;
-- Owner rows and owner promotions are never edited directly (see transfer_ownership); admins can't touch other admins/owners.
create policy mem_update on organization_members for update
  using (role <> 'owner' and (has_org_role(org_id, array['owner']) or (has_org_role(org_id, array['admin']) and role <> 'admin')))
  with check (role <> 'owner' and status in ('active','suspended') and (has_org_role(org_id, array['owner']) or (has_org_role(org_id, array['admin']) and role <> 'admin')));
drop policy if exists mem_delete on organization_members;
create policy mem_delete on organization_members for delete using (
  user_id = auth.uid()                                                                  -- leave (last owner is protected by trigger)
  or (role <> 'owner' and (has_org_role(org_id, array['owner']) or (has_org_role(org_id, array['admin']) and role <> 'admin'))));

-- ───────── 6. Configurable limits (server-side, concurrency-safe) ─────────
create table if not exists platform_limits (
  key text primary key, int_value integer not null check (int_value >= 0),
  updated_by uuid references auth.users(id) on delete set null, updated_at timestamptz not null default now());
create table if not exists user_limit_overrides (
  user_id uuid not null references auth.users(id) on delete cascade, key text not null references platform_limits(key) on delete cascade,
  int_value integer not null check (int_value >= 0), updated_by uuid references auth.users(id) on delete set null, updated_at timestamptz not null default now(),
  primary key (user_id, key));
alter table platform_limits enable row level security;
alter table user_limit_overrides enable row level security;                            -- no policies: changed only through the platform_* functions
revoke all on platform_limits, user_limit_overrides from anon, authenticated;
grant select, insert, update, delete on platform_limits, user_limit_overrides to service_role;
insert into platform_limits (key, int_value) values ('max_orgs_per_user', 3) on conflict (key) do nothing;

create or replace function limit_for(p_user uuid, p_key text) returns integer language sql stable security definer set search_path = public as $$
  select coalesce((select o.int_value from user_limit_overrides o where o.user_id = p_user and o.key = p_key), (select l.int_value from platform_limits l where l.key = p_key)) $$;
revoke execute on function limit_for(uuid, text) from public, anon, authenticated;
grant execute on function limit_for(uuid, text) to service_role;

create or replace function platform_set_limit(p_key text, p_value integer) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_value is null or p_value < 0 then raise exception 'invalid_value' using errcode = 'P0001'; end if;
  insert into platform_limits (key, int_value, updated_by) values (p_key, p_value, auth.uid())
    on conflict (key) do update set int_value = excluded.int_value, updated_by = excluded.updated_by, updated_at = now();
  perform write_audit(null, 'platform.limit_set', 'limit', p_key, jsonb_build_object('value', p_value));
end $$;
create or replace function platform_set_user_limit(p_user uuid, p_key text, p_value integer) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from platform_limits where key = p_key) then raise exception 'unknown_limit' using errcode = 'P0001'; end if;
  if p_value is null then delete from user_limit_overrides where user_id = p_user and key = p_key;     -- NULL removes the override
  else
    if p_value < 0 then raise exception 'invalid_value' using errcode = 'P0001'; end if;
    insert into user_limit_overrides (user_id, key, int_value, updated_by) values (p_user, p_key, p_value, auth.uid())
      on conflict (user_id, key) do update set int_value = excluded.int_value, updated_by = excluded.updated_by, updated_at = now();
  end if;
  perform write_audit(null, 'platform.user_limit_set', 'user', p_user::text, jsonb_build_object('key', p_key, 'value', p_value));
end $$;

-- create_organization: now serialized per user (advisory lock) so parallel calls cannot exceed the limit.
create or replace function create_organization(p_name text) returns uuid language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_uid uuid := auth.uid(); v_limit integer; v_count integer;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtextextended('nasaq:create_org:' || v_uid::text, 0));
  v_limit := limit_for(v_uid, 'max_orgs_per_user');
  select count(*) into v_count from organization_members where user_id = v_uid and role = 'owner' and status = 'active';
  if v_limit is not null and v_count >= v_limit then raise exception 'org_limit_reached' using errcode = 'P0001'; end if;
  insert into organizations (name, created_by) values (btrim(p_name), v_uid) returning id into v_org;
  insert into organization_members (org_id, user_id, role) values (v_org, v_uid, 'owner');
  perform write_audit(v_org, 'org.create', 'organization', v_org::text, null);
  return v_org;
end $$;

-- ───────── 7. Platform-level organization control (no access to business data) ─────────
create or replace function platform_set_org_status(p_org uuid, p_status text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('active','suspended') then raise exception 'invalid_value' using errcode = 'P0001'; end if;
  update organizations set status = p_status where id = p_org;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform write_audit(p_org, 'org.status_change', 'organization', p_org::text, jsonb_build_object('status', p_status));
end $$;

-- ───────── 8. Ownership transfer ─────────
create or replace function transfer_ownership(p_org uuid, p_new_owner uuid, p_keep_owner boolean default false) returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_target organization_members%rowtype;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not has_org_role(p_org, array['owner']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_new_owner is null or p_new_owner = v_uid then raise exception 'invalid_target' using errcode = 'P0001'; end if;
  perform 1 from organization_members where org_id = p_org and role = 'owner' and status = 'active' order by id for update;   -- serialize concurrent transfers
  if not has_org_role(p_org, array['owner']) then raise exception 'forbidden' using errcode = '42501'; end if;                 -- re-check after the lock
  select * into v_target from organization_members where org_id = p_org and user_id = p_new_owner and status = 'active' for update;
  if not found or v_target.role = 'client' then raise exception 'invalid_target' using errcode = 'P0001'; end if;
  update organization_members set role = 'owner' where id = v_target.id;
  if not p_keep_owner then update organization_members set role = 'admin' where org_id = p_org and user_id = v_uid; end if;
  perform write_audit(p_org, 'org.transfer_ownership', 'member', p_new_owner::text, jsonb_build_object('kept_previous_owner', p_keep_owner));
end $$;

-- ───────── 9. Invitations (the only way to add a member) ─────────
create table if not exists organization_invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and length(email) between 3 and 254 and position('@' in email) > 1),
  role text not null check (role in ('admin','strategist','media_buyer','content_creator','account_manager','client')),   -- never 'owner'
  job_title text,
  token_hash bytea not null unique,                                                    -- sha256 of the token; the token itself is shown once and never stored
  status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
  expires_at timestamptz not null,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz);
create unique index if not exists organization_invitations_one_pending on organization_invitations (org_id, email) where status = 'pending';
create index if not exists organization_invitations_org on organization_invitations (org_id, created_at desc);
alter table organization_invitations enable row level security;
revoke all on organization_invitations from anon, authenticated;
grant select (id, org_id, email, role, job_title, status, expires_at, invited_by, created_at, accepted_by, accepted_at) on organization_invitations to authenticated;   -- token_hash is never readable
grant select, insert, update, delete on organization_invitations to service_role;
drop policy if exists inv_select on organization_invitations;
create policy inv_select on organization_invitations for select using (has_org_role(org_id, array['owner','admin']));

create or replace function create_invitation(p_org uuid, p_email text, p_role text, p_job_title text default null, p_valid_hours integer default 168)
returns table (invitation_id uuid, token text, expires_at timestamptz) language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_email text := lower(btrim(p_email)); v_token text; v_id uuid; v_exp timestamptz;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_role not in ('admin','strategist','media_buyer','content_creator','account_manager','client') then raise exception 'invalid_role' using errcode = 'P0001'; end if;
  if not (has_org_role(p_org, array['owner']) or (has_org_role(p_org, array['admin']) and p_role <> 'admin')) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_email is null or length(v_email) < 3 or length(v_email) > 254 or position('@' in v_email) <= 1 then raise exception 'invalid_email' using errcode = 'P0001'; end if;
  if p_valid_hours is null or p_valid_hours < 1 or p_valid_hours > 720 then raise exception 'invalid_validity' using errcode = 'P0001'; end if;
  update organization_invitations set status = 'expired' where org_id = p_org and email = v_email and status = 'pending' and organization_invitations.expires_at <= now();
  if exists (select 1 from organization_members m join auth.users u on u.id = m.user_id where m.org_id = p_org and lower(u.email) = v_email) then raise exception 'already_member' using errcode = 'P0001'; end if;
  if exists (select 1 from organization_invitations i where i.org_id = p_org and i.email = v_email and i.status = 'pending') then raise exception 'invitation_exists' using errcode = 'P0001'; end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_exp := now() + make_interval(hours => p_valid_hours);
  insert into organization_invitations (org_id, email, role, job_title, token_hash, expires_at, invited_by)
    values (p_org, v_email, p_role, p_job_title, sha256(convert_to(v_token, 'UTF8')), v_exp, v_uid) returning id into v_id;
  perform write_audit(p_org, 'invitation.create', 'invitation', v_id::text, jsonb_build_object('role', p_role));
  return query select v_id, v_token, v_exp;
end $$;

create or replace function accept_invitation(p_token text) returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_email text; v_confirmed timestamptz; v_inv organization_invitations%rowtype;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select lower(email), email_confirmed_at into v_email, v_confirmed from auth.users where id = v_uid;
  select * into v_inv from organization_invitations where token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8')) for update;      -- row lock: a token is single-use even under concurrency
  -- One generic error for unknown / used / revoked / wrong account, so nothing can be probed.
  if not found or v_inv.status <> 'pending' or v_email is null or v_confirmed is null or v_inv.email <> v_email then raise exception 'invalid_invitation' using errcode = 'P0001'; end if;
  if v_inv.expires_at <= now() then raise exception 'invitation_expired' using errcode = 'P0001'; end if;
  if not exists (select 1 from organizations where id = v_inv.org_id and status = 'active') then raise exception 'invalid_invitation' using errcode = 'P0001'; end if;
  if exists (select 1 from organization_members where org_id = v_inv.org_id and user_id = v_uid) then raise exception 'already_member' using errcode = 'P0001'; end if;
  insert into organization_members (org_id, user_id, role, job_title) values (v_inv.org_id, v_uid, v_inv.role, v_inv.job_title);
  update organization_invitations set status = 'accepted', accepted_by = v_uid, accepted_at = now() where id = v_inv.id;
  perform write_audit(v_inv.org_id, 'invitation.accept', 'invitation', v_inv.id::text, null);
  return v_inv.org_id;
end $$;

create or replace function revoke_invitation(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_inv organization_invitations%rowtype;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_inv from organization_invitations where id = p_id for update;
  if not found or not (has_org_role(v_inv.org_id, array['owner']) or (has_org_role(v_inv.org_id, array['admin']) and v_inv.role <> 'admin')) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_inv.status <> 'pending' then raise exception 'not_pending' using errcode = 'P0001'; end if;
  update organization_invitations set status = 'revoked' where id = p_id;
  perform write_audit(v_inv.org_id, 'invitation.revoke', 'invitation', p_id::text, null);
end $$;

-- ───────── 10. Function privileges: authenticated users only (never anon / public) ─────────
revoke execute on function create_organization(text), is_platform_admin(), platform_set_limit(text, integer), platform_set_user_limit(uuid, text, integer), platform_set_org_status(uuid, text),
  transfer_ownership(uuid, uuid, boolean), create_invitation(uuid, text, text, text, integer), accept_invitation(text), revoke_invitation(uuid) from public, anon;
grant execute on function create_organization(text), is_platform_admin(), platform_set_limit(text, integer), platform_set_user_limit(uuid, text, integer), platform_set_org_status(uuid, text),
  transfer_ownership(uuid, uuid, boolean), create_invitation(uuid, text, text, text, integer), accept_invitation(text), revoke_invitation(uuid) to authenticated, service_role;

insert into schema_migrations_manual (name, note) values ('0007_org_security_revision', 'Phase 0 security revision') on conflict (name) do nothing;
