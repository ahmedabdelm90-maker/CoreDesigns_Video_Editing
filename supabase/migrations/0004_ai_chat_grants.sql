-- Fix for 0003 on projects where new public tables are NOT auto-granted (error 42501 "permission denied for table ai_conversations").
-- The Edge Function writes with service_role; browsers read their own rows (RLS) with authenticated. Safe to re-run.
grant usage on schema public to service_role, authenticated;
grant select, insert, update, delete on public.profiles, public.ai_conversations, public.ai_messages, public.ai_usage_log, public.ai_model_pricing to service_role;
grant select on public.profiles, public.ai_conversations, public.ai_messages, public.ai_usage_log, public.ai_model_pricing to authenticated;
grant delete on public.ai_conversations, public.ai_messages to authenticated;       -- users may delete their own history (RLS: owner only)
grant update (title) on public.ai_conversations to authenticated;
grant update (full_name) on public.profiles to authenticated;
-- anon gets nothing on these tables.
