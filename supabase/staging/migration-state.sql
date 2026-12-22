-- READ-ONLY. Tells you which migrations are really applied on THIS database (Supabase keeps no history because SQL is run by hand).
-- Run it in the SQL Editor of the project you want to inspect (production or staging) and send the result table. Changes nothing.
with probes(name, expected, found) as (values
 ('0001 (obsolete portal draft — must be NOT APPLIED)', 4, (select count(*) from (values (to_regclass('public.portal_settings')),(to_regclass('public.portal_memberships')),(to_regclass('public.client_invitations')),(to_regclass('public.approval_policies'))) v(x) where x is not null)),
 ('0002 platform brand / super admins', 2, (select count(*) from (values (to_regclass('public.platform_super_admins')),(to_regclass('public.platform_brand'))) v(x) where x is not null)),
 ('0003 profiles + AI chat', 5, (select count(*) from (values (to_regclass('public.profiles')),(to_regclass('public.ai_conversations')),(to_regclass('public.ai_messages')),(to_regclass('public.ai_usage_log')),(to_regclass('public.ai_model_pricing'))) v(x) where x is not null)),
 ('0004 AI grants', 1, (select count(*) from (select 1 where to_regclass('public.ai_conversations') is not null and has_table_privilege('service_role','public.ai_conversations','select')) v)),
 ('0005 knowledge base', 4, (select count(*) from (values (to_regclass('public.kb_documents')),(to_regclass('public.kb_chunks'))) v(x) where x is not null) + (select count(*) from pg_extension where extname='vector') + (select count(*) from storage.buckets where id='kb-files')),
 ('0006 organizations (original)', 3, (select count(*) from (values (to_regclass('public.organizations')),(to_regclass('public.organization_members')),(to_regclass('public.audit_log'))) v(x) where x is not null)),
 ('0007 security revision', 5, (select count(*) from (values (to_regclass('public.organization_invitations')),(to_regclass('public.platform_limits')),(to_regclass('public.user_limit_overrides')),(to_regclass('public.schema_migrations_manual'))) v(x) where x is not null) + (select count(*) from pg_proc where proname='accept_invitation')))
select name, expected, found,
       case when found = 0 then 'NOT APPLIED' when found = expected then 'APPLIED' else 'PARTIAL — stop and investigate' end as status
from probes order by name;
