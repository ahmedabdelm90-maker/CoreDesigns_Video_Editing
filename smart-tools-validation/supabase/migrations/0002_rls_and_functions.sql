-- Row Level Security + secure submit function
create or replace function has_role(r app_role) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from user_roles where user_id = auth.uid() and role = r) $$;
create or replace function is_staff() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from user_roles where user_id = auth.uid()) $$;
create or replace function can_see_contacts() returns boolean language sql stable security definer set search_path = public as $$ select has_role('super_admin') or has_role('beta_manager') $$;

do $$ declare t text; begin
  foreach t in array array['profiles','user_roles','surveys','survey_versions','survey_sections','questions','question_options','survey_sessions','responses','response_answers','response_contacts','tracking_sources','beta_leads','lead_notes','lead_followups','feature_priorities','report_exports','audit_logs','app_settings'] loop
    execute format('alter table %I enable row level security', t);
  end loop; end $$;

-- Public (anon): read ONLY the published survey. No reads of responses/contacts. No direct inserts: submission goes through submit_survey().
create policy pub_surveys on surveys for select to anon using (true);
create policy pub_versions on survey_versions for select to anon using (is_published);
create policy pub_sections on survey_sections for select to anon using (exists (select 1 from survey_versions v where v.id = version_id and v.is_published));
create policy pub_questions on questions for select to anon using (exists (select 1 from survey_versions v where v.id = version_id and v.is_published));
create policy pub_options on question_options for select to anon using (exists (select 1 from questions q join survey_versions v on v.id = q.version_id where q.id = question_id and v.is_published));

-- Staff
create policy staff_read_versions on survey_versions for select to authenticated using (is_staff());
create policy admin_write_versions on survey_versions for all to authenticated using (has_role('super_admin')) with check (has_role('super_admin'));
create policy staff_read_sections on survey_sections for select to authenticated using (is_staff());
create policy admin_write_sections on survey_sections for all to authenticated using (has_role('super_admin')) with check (has_role('super_admin'));
create policy staff_read_questions on questions for select to authenticated using (is_staff());
create policy admin_write_questions on questions for all to authenticated using (has_role('super_admin')) with check (has_role('super_admin'));
create policy staff_read_options on question_options for select to authenticated using (is_staff());
create policy admin_write_options on question_options for all to authenticated using (has_role('super_admin')) with check (has_role('super_admin'));
create policy staff_read_sessions on survey_sessions for select to authenticated using (is_staff());
create policy staff_read_responses on responses for select to authenticated using (is_staff());
create policy staff_read_answers on response_answers for select to authenticated using (is_staff());
create policy staff_read_tracking on tracking_sources for select to authenticated using (is_staff());
create policy contacts_read on response_contacts for select to authenticated using (can_see_contacts());
create policy admin_delete_resp on responses for delete to authenticated using (has_role('super_admin'));
create policy staff_read_leads on beta_leads for select to authenticated using (is_staff());
create policy beta_write_leads on beta_leads for all to authenticated using (has_role('super_admin') or has_role('beta_manager')) with check (has_role('super_admin') or has_role('beta_manager'));
create policy staff_read_notes on lead_notes for select to authenticated using (is_staff());
create policy beta_write_notes on lead_notes for all to authenticated using (has_role('super_admin') or has_role('beta_manager')) with check (has_role('super_admin') or has_role('beta_manager'));
create policy staff_read_fu on lead_followups for select to authenticated using (is_staff());
create policy beta_write_fu on lead_followups for all to authenticated using (has_role('super_admin') or has_role('beta_manager')) with check (has_role('super_admin') or has_role('beta_manager'));
create policy staff_read_prio on feature_priorities for select to authenticated using (is_staff());
create policy prio_write on feature_priorities for all to authenticated using (has_role('super_admin') or has_role('research_analyst')) with check (has_role('super_admin') or has_role('research_analyst'));
create policy staff_read_exports on report_exports for select to authenticated using (is_staff());
create policy staff_insert_exports on report_exports for insert to authenticated with check (user_id = auth.uid());
create policy admin_read_audit on audit_logs for select to authenticated using (has_role('super_admin'));
create policy admin_settings on app_settings for all to authenticated using (has_role('super_admin')) with check (has_role('super_admin'));
create policy self_profile on profiles for select to authenticated using (id = auth.uid() or has_role('super_admin'));
create policy admin_roles on user_roles for all to authenticated using (has_role('super_admin')) with check (has_role('super_admin'));

-- Atomic, idempotent submission (called with the anon key; validates server-side)
create or replace function submit_survey(p_idempotency uuid, p_version uuid, p_answers jsonb, p_contact jsonb, p_tracking jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare v_sess uuid; v_resp uuid; v_short text; k text; a jsonb; q questions%rowtype; consent boolean;
begin
  if not exists (select 1 from survey_versions v join surveys s on s.id = v.survey_id where v.id = p_version and v.is_published and s.status = 'open') then raise exception 'survey_closed'; end if;
  select id into v_sess from survey_sessions where idempotency_key = p_idempotency;
  if v_sess is not null then select short_id into v_short from responses where session_id = v_sess; return v_short; end if;
  for q in select * from questions where version_id = p_version and enabled and required loop
    if p_answers -> q.qkey is null then raise exception 'missing_required:%', q.qkey; end if;
  end loop;
  consent := coalesce((p_contact ->> 'consent')::boolean, false);
  if consent and coalesce(p_contact ->> 'whatsapp','') = '' and coalesce(p_contact ->> 'email','') = '' then raise exception 'consent_requires_contact'; end if;
  insert into survey_sessions (version_id, idempotency_key, status, completed_at) values (p_version, p_idempotency, 'complete', now()) returning id into v_sess;
  v_short := 'R-' || lpad((select count(*) + 1 from responses)::text, 4, '0');
  insert into responses (session_id, version_id, short_id) values (v_sess, p_version, v_short) returning id into v_resp;
  for k, a in select * from jsonb_each(p_answers) loop
    if k not in (select qkey from questions where version_id = p_version) then continue; end if;
    insert into response_answers (response_id, qkey, option_keys, text_value, number_value, other_text)
    values (v_resp, k, case when jsonb_typeof(a -> 'v') = 'array' then array(select jsonb_array_elements_text(a -> 'v')) when jsonb_typeof(a -> 'v') = 'string' and (a ->> 'kind') = 'choice' then array[a ->> 'v'] end,
            case when (a ->> 'kind') = 'text' then left(a ->> 'v', 2000) end, case when (a ->> 'kind') = 'number' then (a ->> 'v')::numeric end, left(a ->> 'other', 200));
  end loop;
  if p_contact is not null and p_contact <> '{}'::jsonb then
    insert into response_contacts (response_id, full_name, company, whatsapp, email, consent, consent_at) values (v_resp, left(p_contact ->> 'name',120), left(p_contact ->> 'company',120), nullif(p_contact ->> 'whatsapp',''), nullif(p_contact ->> 'email',''), consent, case when consent then now() end);
  end if;
  insert into tracking_sources (session_id, channel, utm_source, utm_medium, utm_campaign, utm_content, utm_term, referrer_host, device_type) values (v_sess, p_tracking ->> 'channel', p_tracking ->> 'utm_source', p_tracking ->> 'utm_medium', p_tracking ->> 'utm_campaign', p_tracking ->> 'utm_content', p_tracking ->> 'utm_term', p_tracking ->> 'referrer_host', p_tracking ->> 'device_type');
  return v_short;
end $$;
revoke all on function submit_survey from public; grant execute on function submit_survey to anon, authenticated;
-- Rate limiting / spam: put an Edge Function in front of submit_survey (IP bucket + honeypot + Turnstile), keep service key server-side only.
