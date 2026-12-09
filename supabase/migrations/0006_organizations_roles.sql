-- NASAQ — Phase 09, slice 2 foundation: organizations, memberships, org roles, audit log. ADDITIVE ONLY.
-- Does not alter or drop any existing table, policy or function. Run once in the SQL Editor (run the pre-check first).
-- Platform admin = profiles.role = 'super_admin' (from 0003). Platform admins see org metadata ONLY, not client content.

create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  status text not null default 'active' check (status in ('active','suspended')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now());

create table if not exists organization_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','strategist','media_buyer','content_creator','account_manager','client')),
  job_title text,                                     -- legacy/free label (e.g. designer, videoEditor); permissions come from `role`
  status text not null default 'active' check (status in ('active','invited','suspended')),
  created_at timestamptz not null default now(),
  unique (org_id, user_id));
create index if not exists organization_members_user on organization_members (user_id) where status = 'active';

create table if not exists audit_log (
  id bigint generated always as identity primary key,
  org_id uuid references organizations(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null, target_type text, target_id text, details jsonb,
  created_at timestamptz not null default now());
create index if not exists audit_log_org on audit_log (org_id, created_at desc);

-- Helpers (SECURITY DEFINER so policies can read memberships without recursion; they only answer about auth.uid()).
create or replace function is_platform_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'super_admin') $$;
create or replace function is_org_member(o uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members m join organizations g on g.id = m.org_id
                 where m.org_id = o and m.user_id = auth.uid() and m.status = 'active' and g.status = 'active') $$;
create or replace function has_org_role(o uuid, roles text[]) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members m join organizations g on g.id = m.org_id
                 where m.org_id = o and m.user_id = auth.uid() and m.status = 'active' and g.status = 'active' and m.role = any(roles)) $$;

-- Creating an organization is only possible through this function: the creator becomes its owner. A user may own several.
create or replace function create_organization(p_name text) returns uuid language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  insert into organizations (name, created_by) values (btrim(p_name), auth.uid()) returning id into v_org;
  insert into organization_members (org_id, user_id, role) values (v_org, auth.uid(), 'owner');
  insert into audit_log (org_id, actor_id, action, target_type, target_id) values (v_org, auth.uid(), 'org.create', 'organization', v_org::text);
  return v_org;
end $$;

-- An organization must always keep at least one active owner.
create or replace function protect_last_owner() returns trigger language plpgsql security definer set search_path = public as $$
declare v_org uuid := coalesce(old.org_id, new.org_id);
begin
  if old.role = 'owner' and old.status = 'active' and (tg_op = 'DELETE' or new.role <> 'owner' or new.status <> 'active') then
    if not exists (select 1 from organizations where id = v_org) then return coalesce(new, old); end if;   -- org itself is being deleted (cascade)
    if not exists (select 1 from organization_members where org_id = v_org and role = 'owner' and status = 'active' and id <> old.id) then
      raise exception 'last_owner' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists organization_members_last_owner on organization_members;
create trigger organization_members_last_owner before update or delete on organization_members for each row execute function protect_last_owner();

alter table organizations enable row level security;
alter table organization_members enable row level security;
alter table audit_log enable row level security;

-- organizations: members read; owner/admin rename. No direct insert/delete (use create_organization).
drop policy if exists org_select on organizations;
create policy org_select on organizations for select using (is_org_member(id) or is_platform_admin());
drop policy if exists org_update on organizations;
create policy org_update on organizations for update using (has_org_role(id, array['owner','admin'])) with check (has_org_role(id, array['owner','admin']));

-- members: members read the roster; owner manages everyone; admin manages everyone except owners/admins.
drop policy if exists mem_select on organization_members;
create policy mem_select on organization_members for select using (user_id = auth.uid() or (is_org_member(org_id) and not has_org_role(org_id, array['client'])));  -- business-owner clients see only themselves
drop policy if exists mem_insert on organization_members;
create policy mem_insert on organization_members for insert with check (
  has_org_role(org_id, array['owner']) or (has_org_role(org_id, array['admin']) and role not in ('owner','admin')));
drop policy if exists mem_update on organization_members;
create policy mem_update on organization_members for update
  using (has_org_role(org_id, array['owner']) or (has_org_role(org_id, array['admin']) and role not in ('owner','admin')))
  with check (has_org_role(org_id, array['owner']) or (has_org_role(org_id, array['admin']) and role not in ('owner','admin')));
drop policy if exists mem_delete on organization_members;
create policy mem_delete on organization_members for delete using (
  user_id = auth.uid() or has_org_role(org_id, array['owner']) or (has_org_role(org_id, array['admin']) and role not in ('owner','admin')));

-- audit_log: org owner/admin read their org's entries; platform admin reads all; writes only via service_role / SECURITY DEFINER functions.
drop policy if exists audit_select on audit_log;
create policy audit_select on audit_log for select using ((org_id is not null and has_org_role(org_id, array['owner','admin'])) or is_platform_admin());

-- Grants (new tables are not auto-granted on this project; RLS above still decides row access).
revoke all on organizations, organization_members, audit_log from anon;
grant select, update on organizations to authenticated;
grant select, insert, update, delete on organization_members to authenticated;
grant select on audit_log to authenticated;
grant select, insert, update, delete on organizations, organization_members, audit_log to service_role;
grant usage, select on all sequences in schema public to service_role;
revoke execute on function create_organization(text), is_platform_admin(), is_org_member(uuid), has_org_role(uuid, text[]) from public, anon;
grant execute on function create_organization(text), is_platform_admin(), is_org_member(uuid), has_org_role(uuid, text[]) to authenticated, service_role;
