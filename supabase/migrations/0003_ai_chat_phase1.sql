-- STRATEGY OS / SMART TOOLS — AI chat, Phase 1 (Marketing Consultant). Apply with `supabase db push`.
-- Auth: Supabase Auth (auth.users). Writes to ai_* tables happen ONLY from the ai-chat Edge Function (service role); browsers can only read their own rows.

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text, full_name text,
  role text not null default 'member' check (role in ('member','admin','super_admin')),
  created_at timestamptz not null default now());
alter table profiles enable row level security;
create policy profiles_select_own on profiles for select using (id = auth.uid());
create policy profiles_update_own on profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on profiles from anon, authenticated; grant update (full_name) on profiles to authenticated; -- role can never be self-edited
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into profiles (id, email, full_name) values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', '')) on conflict (id) do nothing; return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

create table if not exists ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_ref text not null,            -- client id inside the app (Phase 1: the app's db is still local; becomes a FK when clients move to Supabase)
  client_name text, mode text not null default 'marketing_consultant', title text,
  provider text, model text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on ai_conversations (user_id, client_ref, updated_at desc);
alter table ai_conversations enable row level security;
create policy conv_select_own on ai_conversations for select using (user_id = auth.uid());
create policy conv_delete_own on ai_conversations for delete using (user_id = auth.uid());
create policy conv_update_own on ai_conversations for update using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on ai_conversations from anon, authenticated; grant update (title) on ai_conversations to authenticated;

create table if not exists ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ai_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')), content text not null,
  sources jsonb not null default '[]', status text not null default 'complete' check (status in ('complete','stopped','error')),
  created_at timestamptz not null default now());
create index on ai_messages (conversation_id, created_at);
alter table ai_messages enable row level security;
create policy msg_select_own on ai_messages for select using (user_id = auth.uid());
create policy msg_delete_own on ai_messages for delete using (user_id = auth.uid());

create table if not exists ai_usage_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_ref text, conversation_id uuid references ai_conversations(id) on delete set null,
  mode text not null, provider text not null, model text not null,
  input_tokens int, output_tokens int,            -- null = provider did not report (never 0)
  est_cost_usd numeric(12,6),                     -- null = no price configured for the model
  status text not null default 'pending' check (status in ('pending','ok','error','stopped')), error text, latency_ms int,
  created_at timestamptz not null default now());
create index on ai_usage_log (user_id, created_at desc);
alter table ai_usage_log enable row level security;
create policy usage_select_own on ai_usage_log for select using (user_id = auth.uid());

-- Per-million-token prices are configuration (admin-managed), not code. Empty => cost shows as "not calculated".
create table if not exists ai_model_pricing (
  provider text not null, model text not null, input_per_mtok numeric, output_per_mtok numeric, currency text not null default 'USD', updated_at timestamptz default now(),
  primary key (provider, model));
alter table ai_model_pricing enable row level security;
create policy pricing_read on ai_model_pricing for select to authenticated using (true);

-- No insert/update/delete policies on ai_messages / ai_usage_log / ai_model_pricing for app users: only the service role writes.
revoke insert, delete, truncate on ai_usage_log, ai_model_pricing from anon, authenticated;
revoke insert, update on ai_messages from anon, authenticated;
revoke insert on ai_conversations from anon, authenticated;
