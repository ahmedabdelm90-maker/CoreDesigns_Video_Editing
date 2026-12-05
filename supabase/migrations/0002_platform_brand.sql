-- SMART TOOLS — official platform brand (PREPARED, NOT DEPLOYED). Review before applying.
-- The platform logo is NOT workspace data. Everyone may read it; only the platform owner (Super Admin) may change it.
create table platform_super_admins (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz default now());
create table platform_brand (id boolean primary key default true check (id), -- single row
  logo_path text not null, mark_path text not null, version int not null default 1, updated_by uuid references auth.users(id), updated_at timestamptz default now());
alter table platform_brand enable row level security;
alter table platform_super_admins enable row level security; -- no policies = nobody but service role
create policy platform_brand_read on platform_brand for select using (true);
create policy platform_brand_write on platform_brand for update using (exists (select 1 from platform_super_admins s where s.user_id = auth.uid()))
  with check (exists (select 1 from platform_super_admins s where s.user_id = auth.uid()));
-- no insert / delete policies: the row can never be removed or duplicated by any app user (incl. org admins).
revoke insert, delete, truncate on platform_brand from anon, authenticated;
-- Storage: bucket 'platform-brand' is public-read, write only by Super Admin.
-- insert into storage.buckets (id, name, public) values ('platform-brand','platform-brand', true);
-- create policy brand_assets_read on storage.objects for select using (bucket_id = 'platform-brand');
-- create policy brand_assets_write on storage.objects for all using (bucket_id = 'platform-brand' and exists (select 1 from platform_super_admins s where s.user_id = auth.uid()))
--   with check (bucket_id = 'platform-brand' and exists (select 1 from platform_super_admins s where s.user_id = auth.uid()));
-- Workspace/client logos live in their own columns/buckets (workspace_settings.logo, clients.logo) and never touch platform_brand.
