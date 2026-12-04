-- STRATEGY OS — Client Portal, approvals, notifications (PREPARED, NOT DEPLOYED).
-- Review before applying. Assumes existing tables: organizations, clients, client_contacts, content_items, profiles(user_id, org_id, role).
-- Principle: deny by default. Every portal table has RLS; clients can only read rows of the client they hold an ACTIVE membership for.

create table portal_settings (client_id uuid primary key references clients(id) on delete cascade, enabled boolean not null default false,
  sections text[] not null default '{}', share_brief boolean not null default false, account_manager_id uuid, whatsapp_contact_id uuid, show_account_manager_phone boolean not null default false, updated_at timestamptz default now());
create table portal_memberships (id uuid primary key default gen_random_uuid(), client_id uuid not null references clients(id) on delete cascade, contact_id uuid not null references client_contacts(id),
  user_id uuid references auth.users(id), email text not null, status text not null check (status in ('active','revoked')) default 'active', can_approve boolean not null default false,
  granted_at timestamptz default now(), granted_by uuid, revoked_at timestamptz, revoked_by uuid, last_login_at timestamptz, unique (client_id, contact_id));
create table client_invitations (id uuid primary key default gen_random_uuid(), client_id uuid not null references clients(id) on delete cascade, contact_id uuid not null references client_contacts(id),
  email text not null, kind text not null check (kind in ('invite','login')), token_hash text not null unique, status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
  expires_at timestamptz not null, created_at timestamptz default now(), created_by uuid, sent_via text[] default '{}', resend_count int default 0, accepted_at timestamptz);
create table approval_policies (id uuid primary key default gen_random_uuid(), client_id uuid not null references clients(id) on delete cascade, scope text not null check (scope in ('client','platform','format','item')),
  key text, mode text not null check (mode in ('none','internal','client','internalThenClient')), rule text not null check (rule in ('any','all','primary')), approver_ids uuid[] not null default '{}', primary_approver_id uuid,
  updated_at timestamptz default now(), unique (client_id, scope, key));
create table content_versions (id uuid primary key default gen_random_uuid(), client_id uuid not null, content_id uuid not null references content_items(id) on delete cascade, version int not null, fields jsonb not null, hash text not null,
  submitted_by uuid, submitted_at timestamptz default now(), note text, unique (content_id, version));
create table approval_requests (id uuid primary key default gen_random_uuid(), client_id uuid not null, content_id uuid not null references content_items(id) on delete cascade, version_id uuid not null references content_versions(id),
  stage text not null check (stage in ('internal','client')), status text not null check (status in ('pending','approved','changes','superseded','cancelled')) default 'pending', rule text not null, approver_ids uuid[] not null default '{}', primary_approver_id uuid,
  channels text[] default '{}', due_at timestamptz, reminders_sent int default 0, last_reminder_at timestamptz, created_at timestamptz default now(), created_by uuid, closed_at timestamptz);
create table approval_decisions (id uuid primary key default gen_random_uuid(), client_id uuid not null, request_id uuid not null references approval_requests(id), content_id uuid not null, version_id uuid not null references content_versions(id),
  decision text not null check (decision in ('approved','changes')), by_user uuid, by_contact uuid, by_name text, by_role text, comment text, categories text[], bulk boolean default false, at timestamptz default now());
create table content_feedback (id uuid primary key default gen_random_uuid(), client_id uuid not null, content_id uuid not null, version_id uuid not null references content_versions(id), kind text not null, slide int, ts numeric,
  body text not null, visibility text not null check (visibility in ('client','internal')), author_kind text not null, author_id uuid, author_name text, parent_id uuid references content_feedback(id), resolved boolean default false, attachments jsonb default '[]', at timestamptz default now());
create table revision_tasks (id uuid primary key default gen_random_uuid(), client_id uuid not null, content_id uuid not null, version_id uuid references content_versions(id), decision_id uuid, assignee_id uuid, status text default 'open', title text, due_date date, created_at timestamptz default now());
create table notification_prefs (client_id uuid primary key references clients(id) on delete cascade, channel text not null default 'email', language text default 'ar', events jsonb default '{}', reminders jsonb default '{}', account_manager_whatsapp text);
create table notification_events (id uuid primary key default gen_random_uuid(), key text not null unique, type text not null, client_id uuid not null, audience text not null, payload jsonb not null, created_at timestamptz default now());
create table deliveries (id uuid primary key default gen_random_uuid(), key text not null unique, -- idempotency key: one row per (event, recipient, channel)
  event_id uuid references notification_events(id), type text not null, client_id uuid not null, audience text not null, recipient_kind text, recipient_id uuid, recipient_name text, address text, channel text not null check (channel in ('email','whatsapp','inApp')),
  mode text not null check (mode in ('manual','automated','inApp')), template_id text, subject text, body text, link text, related_kind text, related_id uuid, version int,
  status text not null check (status in ('prepared','opened','queued','sent','delivered','read','failed','notConfigured','skipped')), failure text, retries int default 0, read boolean, provider_message_id text, provider_status_at timestamptz, created_at timestamptz default now());
create table client_activity_logs (id uuid primary key default gen_random_uuid(), client_id uuid not null, at timestamptz default now(), actor_id text, actor_name text, actor_role text, action text not null, related_kind text, related_id text, version int, from_status text, to_status text, note text);

-- helpers --------------------------------------------------------------------------------------------------
create function is_staff(c uuid) returns boolean language sql stable security definer as $$
  select exists (select 1 from profiles p join clients cl on cl.org_id = p.org_id where p.user_id = auth.uid() and cl.id = c and p.role <> 'client') $$;
create function portal_member(c uuid) returns boolean language sql stable security definer as $$
  select exists (select 1 from portal_memberships m join portal_settings s on s.client_id = m.client_id
    where m.client_id = c and m.user_id = auth.uid() and m.status = 'active' and s.enabled) $$;
create function portal_can_see(c uuid, sec text) returns boolean language sql stable security definer as $$
  select portal_member(c) and exists (select 1 from portal_settings s where s.client_id = c and sec = any (s.sections)) $$;
create function portal_can_approve(c uuid) returns boolean language sql stable security definer as $$
  select exists (select 1 from portal_memberships m where m.client_id = c and m.user_id = auth.uid() and m.status = 'active' and m.can_approve) $$;

-- RLS ------------------------------------------------------------------------------------------------------
do $$ declare t text; begin foreach t in array array['portal_settings','portal_memberships','client_invitations','approval_policies','content_versions','approval_requests','approval_decisions','content_feedback','revision_tasks','notification_prefs','notification_events','deliveries','client_activity_logs'] loop
  execute format('alter table %I enable row level security', t);
  execute format('create policy staff_all on %I for all using (is_staff(client_id)) with check (is_staff(client_id))', t);
end loop; end $$;
-- clients: read-only on what they are allowed to see. Invitations, activity logs, internal feedback and other clients' rows are NEVER readable by clients.
create policy portal_read_settings on portal_settings for select using (portal_member(client_id));
create policy portal_read_versions on content_versions for select using (portal_can_see(client_id, 'approvals') or portal_can_see(client_id, 'calendar'));
create policy portal_read_requests on approval_requests for select using (portal_can_see(client_id, 'approvals') and stage = 'client');
create policy portal_read_decisions on approval_decisions for select using (portal_can_see(client_id, 'approvals'));
create policy portal_read_feedback on content_feedback for select using (portal_can_see(client_id, 'approvals') and visibility = 'client');
create policy portal_write_feedback on content_feedback for insert with check (portal_can_see(client_id, 'approvals') and visibility = 'client' and author_kind = 'client' and author_id = auth.uid());
create policy portal_read_inapp on deliveries for select using (portal_member(client_id) and channel = 'inApp' and audience = 'client' and recipient_id in (select contact_id from portal_memberships where user_id = auth.uid()));
-- Decisions are written ONLY by the `portal-decide` Edge Function (service role) so the version binding, approver list and policy checks cannot be bypassed from the browser.
-- Content itself is never writable by clients: no insert/update policy exists on content_items for the client role.

-- Storage: private bucket, signed URLs only, path = client_id/...  (create in the dashboard or via supabase CLI)
-- insert into storage.buckets (id, name, public) values ('portal-assets','portal-assets', false);
-- create policy portal_assets_read on storage.objects for select using (bucket_id='portal-assets' and portal_can_see((storage.foldername(name))[1]::uuid, 'assets'));
