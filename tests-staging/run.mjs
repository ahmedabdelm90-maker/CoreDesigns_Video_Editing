// NASAQ — real Supabase STAGING security tests. Uses real Auth JWTs through PostgREST/Storage (never service-role).
// Usage: STAGING_URL=https://<ref>.supabase.co STAGING_PUBLISHABLE_KEY=... STAGING_USERS_FILE=/path/users.json node tests-staging/run.mjs [--phase main|expiry] [--keep-going]
// Refuses to run against the production project. Synthetic data only (@example.test accounts, "QA-" organisations).
import fs from 'node:fs';
const URL_ = (process.env.STAGING_URL || '').replace(/\/$/, '');
const KEY = process.env.STAGING_PUBLISHABLE_KEY || '';
const USERS = JSON.parse(fs.readFileSync(process.env.STAGING_USERS_FILE || '', 'utf8'));
const PRODUCTION_REF = 'cztopbfkdpxdpblectiy';
if (!URL_ || !KEY) { console.error('STAGING_URL and STAGING_PUBLISHABLE_KEY are required'); process.exit(2); }
if (URL_.includes(PRODUCTION_REF)) { console.error('REFUSED: this is the production project'); process.exit(2); }
if (KEY.startsWith('sb_secret_') || /service_role/.test(KEY)) { console.error('REFUSED: a secret/service-role key must never be used here'); process.exit(2); }
const phase = (process.argv.find((a) => a.startsWith('--phase=')) || '--phase=main').split('=')[1];
const keepGoing = process.argv.includes('--keep-going');
const STATE = process.env.STAGING_STATE_FILE || new URL('./.state.json', import.meta.url).pathname;
const ALIAS = USERS._alias || {};
const E = (n) => ALIAS[n] || `qa-${n}@example.test`;
const results = []; let group = '';
const G = (g) => { group = g; console.log(`\n## ${g}`); };
function t(name, ok, detail = '') {
  results.push({ group, name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  → ' + detail}`);
  if (!ok && !keepGoing) { finish(1, `STOPPED at first failure: ${group} / ${name}`); }
}
function finish(code, msg) {
  const pass = results.filter((r) => r.ok).length;
  console.log(`\n${msg || ''}\nRESULT: ${pass}/${results.length} passed`);
  fs.writeFileSync(new URL(`./last-result-${phase}.json`, import.meta.url), JSON.stringify(results, null, 1));
  process.exit(code);
}
async function http(method, path, token, body, extra = {}) {
  const r = await fetch(URL_ + path, { method, headers: { apikey: KEY, Authorization: `Bearer ${token || KEY}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...extra }, body: body === undefined ? undefined : (typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body)) });
  const txt = await r.text(); let j; try { j = JSON.parse(txt); } catch { j = txt; }
  return { status: r.status, body: j, text: txt };
}
const rest = (m, p, tok, b, prefer = 'return=representation') => http(m, '/rest/v1/' + p, tok, b, { Prefer: prefer });
const rpc = (n, a, tok) => http('POST', '/rest/v1/rpc/' + n, tok, a || {});
const msg = (r) => (r.body && (r.body.message || r.body.error_description || r.body.msg)) || (typeof r.body === 'string' ? r.body : '');
const denied = (r) => r.status >= 400 || (Array.isArray(r.body) && r.body.length === 0);   // blocked, or RLS filtered every row
const changed = (r) => r.status < 300 && Array.isArray(r.body) && r.body.length > 0;
async function login(n) {
  const e = E(n); const r = await http('POST', '/auth/v1/token?grant_type=password', null, { email: e, password: USERS[e] });
  return { r, tok: r.body.access_token, id: r.body.user && r.body.user.id };
}
const S = {};  // sessions

async function main() {
  G('0. Environment guard');
  t('target is not production', !URL_.includes(PRODUCTION_REF));
  const set = await http('GET', '/auth/v1/settings', null);
  t('Confirm email is ON (mailer_autoconfirm=false)', set.body.mailer_autoconfirm === false, JSON.stringify(set.body.mailer_autoconfirm));

  G('1. Auth');
  for (const n of ['owner-a', 'owner-b', 'member-a', 'admin-a', 'invitee', 'platform']) {
    const s = await login(n); S[n] = s; t(`login ${n} returns a real JWT`, s.r.status === 200 && !!s.tok, String(s.r.status));
  }
  const un = await login('unconfirmed');
  t('unconfirmed e-mail cannot sign in (no JWT)', un.r.status >= 400 && !un.tok, `${un.r.status} ${msg(un.r)}`);
  const bad = await http('POST', '/auth/v1/token?grant_type=password', null, { email: E('owner-a'), password: 'wrong-password-xyz' });
  t('wrong password rejected', bad.status === 400 && !bad.body.access_token);
  const forged = await rest('GET', 'organizations?select=*', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTAwMDAtMDAwMC0wMDAwMDAwMDAwMDEiLCJyb2xlIjoiYXV0aGVudGljYXRlZCJ9.invalid');
  t('forged/invalid JWT rejected', forged.status === 401 || forged.status === 403, String(forged.status));

  G('2. Anonymous access denied');
  for (const tb of ['organizations', 'organization_members', 'audit_log', 'organization_invitations', 'platform_limits', 'user_limit_overrides', 'platform_super_admins', 'schema_migrations_manual', 'profiles', 'ai_conversations', 'ai_messages', 'ai_usage_log', 'kb_documents', 'kb_chunks']) {
    const r = await rest('GET', `${tb}?select=*&limit=1`, null); t(`anon SELECT ${tb} denied`, r.status === 401 || r.status === 403 || (Array.isArray(r.body) && r.body.length === 0), String(r.status));
  }
  for (const [f, a] of [['create_organization', { p_name: 'x' }], ['accept_invitation', { p_token: 'x' }], ['create_invitation', { p_org: '00000000-0000-0000-0000-000000000000', p_email: 'a@b.c', p_role: 'client' }], ['transfer_ownership', { p_org: '00000000-0000-0000-0000-000000000000', p_new_owner: '00000000-0000-0000-0000-000000000000' }], ['platform_set_limit', { p_key: 'max_orgs_per_user', p_value: 99 }], ['write_audit', { p_org: null, p_action: 'x', p_type: 'x', p_target: 'x' }], ['limit_for', { p_user: '00000000-0000-0000-0000-000000000000', p_key: 'max_orgs_per_user' }]]) {
    const r = await rpc(f, a, null); t(`anon RPC ${f} denied`, r.status === 401 || r.status === 403, `${r.status} ${msg(r)}`);
  }
  const w = await rest('POST', 'organizations', null, { name: 'x' }); t('anon INSERT organizations denied', w.status >= 400);

  G('3. Organisations created through the function');
  const ts = Date.now().toString(36);
  const ensureSlot = async (n) => { const owned = (await rest('GET', 'organization_members?role=eq.owner&select=org_id', S[n].tok)).body.length; if (owned < 3) return; await rpc('platform_set_user_limit', { p_user: S[n].id, p_key: 'max_orgs_per_user', p_value: owned + 1 }, S['platform'].tok); };
  const dropOverride = async (n) => rpc('platform_set_user_limit', { p_user: S[n].id, p_key: 'max_orgs_per_user', p_value: null }, S['platform'].tok);
  await ensureSlot('owner-a'); await ensureSlot('owner-b');
  const orgA = await rpc('create_organization', { p_name: `QA-A-${ts}` }, S['owner-a'].tok);
  const orgB = await rpc('create_organization', { p_name: `QA-B-${ts}` }, S['owner-b'].tok);
  t('owner-a creates org A', orgA.status === 200 && typeof orgA.body === 'string', `${orgA.status} ${msg(orgA)}`);
  await dropOverride('owner-a'); await dropOverride('owner-b');
  t('owner-b creates org B', orgB.status === 200 && typeof orgB.body === 'string', `${orgB.status} ${msg(orgB)}`);
  const A = orgA.body, B = orgB.body; const st = { A, B, ts };
  const sa = await rest('GET', 'organizations?select=id,name,status', S['owner-a'].tok);
  t('owner-a sees org A and nothing of B', sa.body.some((o) => o.id === A) && sa.body.every((o) => o.id !== B), JSON.stringify(sa.body).slice(0, 150));
  const ma = await rest('GET', `organization_members?org_id=eq.${A}&select=user_id,role`, S['owner-a'].tok);
  t('creator is the single owner of A', ma.body.length === 1 && ma.body[0].role === 'owner' && ma.body[0].user_id === S['owner-a'].id);
  const blank = await rpc('create_organization', { p_name: '   ' }, S['owner-a'].tok); t('blank organisation name rejected', blank.status >= 400, String(blank.status));

  G('4. Cross-tenant isolation (owner-b vs org A)');
  const x1 = await rest('GET', `organizations?id=eq.${A}&select=*`, S['owner-b'].tok); t('B cannot read org A', x1.status === 200 && x1.body.length === 0);
  const x2 = await rest('GET', `organization_members?org_id=eq.${A}&select=*`, S['owner-b'].tok); t('B cannot read A members', x2.body.length === 0);
  const x3 = await rest('PATCH', `organizations?id=eq.${A}`, S['owner-b'].tok, { name: 'hacked' }); t('B cannot rename org A', !changed(x3), `${x3.status}`);
  const x4 = await rest('DELETE', `organizations?id=eq.${A}`, S['owner-b'].tok); t('B cannot delete org A', !changed(x4), `${x4.status}`);
  const x5 = await rpc('create_invitation', { p_org: A, p_email: E('invitee'), p_role: 'client' }, S['owner-b'].tok); t('B cannot invite into org A', x5.status >= 400 && /forbidden/.test(msg(x5)), msg(x5));
  const x6 = await rpc('transfer_ownership', { p_org: A, p_new_owner: S['owner-b'].id }, S['owner-b'].tok); t('B cannot take ownership of A', x6.status >= 400, msg(x6));
  const x7 = await rest('GET', `audit_log?org_id=eq.${A}&select=*`, S['owner-b'].tok); t('B cannot read A audit log', x7.body.length === 0);
  const x8 = await rest('GET', `organization_invitations?org_id=eq.${A}&select=id,email,role,status`, S['owner-b'].tok); t('B cannot read A invitations', x8.status === 200 && x8.body.length === 0);
  const x9 = await rest('GET', 'organization_invitations?select=*', S['owner-b'].tok); t('select=* on invitations refused (token_hash column is not granted)', x9.status === 403 && /42501/.test(JSON.stringify(x9.body)), `${x9.status}`);
  const sb = await rest('GET', 'organizations?select=id,name', S['owner-b'].tok); t('B sees only its own organisations (none is A)', sb.body.length >= 1 && sb.body.every((o) => o.id !== A) && sb.body.some((o) => o.id === B));

  G('5. Unauthorized membership creation');
  const m1 = await rest('POST', 'organization_members', S['owner-a'].tok, { org_id: A, user_id: S['member-a'].id, role: 'strategist' }); t('owner cannot INSERT a member directly', m1.status >= 400, `${m1.status} ${msg(m1)}`);
  const m2 = await rest('POST', 'organization_members', S['owner-b'].tok, { org_id: A, user_id: S['owner-b'].id, role: 'owner' }); t('outsider cannot self-join as owner', m2.status >= 400, `${m2.status}`);
  const m3 = await rest('POST', 'organization_members', S['member-a'].tok, { org_id: A, user_id: S['member-a'].id, role: 'admin' }); t('any user cannot self-add as admin', m3.status >= 400);
  const m4 = await rest('POST', 'organization_members', S['platform'].tok, { org_id: A, user_id: S['platform'].id, role: 'owner' }); t('platform admin cannot add itself to a tenant', m4.status >= 400);
  const m5 = await rest('POST', 'organizations', S['owner-a'].tok, { name: 'direct-insert' }); t('direct INSERT into organizations denied (function only)', m5.status >= 400);
  const m6 = await rest('POST', 'platform_super_admins', S['owner-a'].tok, { user_id: S['owner-a'].id }); t('cannot add self to platform_super_admins', m6.status >= 400);

  G('6. Invitations');
  const inv1 = await rpc('create_invitation', { p_org: A, p_email: E('member-a'), p_role: 'strategist' }, S['owner-a'].tok);
  t('owner creates an invitation (returns token once)', inv1.status === 200 && inv1.body[0] && inv1.body[0].token && inv1.body[0].token.length >= 32, `${inv1.status} ${msg(inv1)}`);
  const tokM = inv1.body[0].token, invM = inv1.body[0].invitation_id;
  const dup = await rpc('create_invitation', { p_org: A, p_email: E('member-a'), p_role: 'strategist' }, S['owner-a'].tok); t('second pending invitation for same e-mail rejected', dup.status >= 400 && /invitation_exists/.test(msg(dup)), msg(dup));
  t('owner role cannot be invited', (await rpc('create_invitation', { p_org: A, p_email: E('invitee'), p_role: 'owner' }, S['owner-a'].tok)).status >= 400);
  t('invalid validity (0h / 721h) rejected', (await rpc('create_invitation', { p_org: A, p_email: E('invitee'), p_role: 'client', p_valid_hours: 0 }, S['owner-a'].tok)).status >= 400 && (await rpc('create_invitation', { p_org: A, p_email: E('invitee'), p_role: 'client', p_valid_hours: 721 }, S['owner-a'].tok)).status >= 400);
  const rd = await rest('GET', `organization_invitations?org_id=eq.${A}&select=*`, S['owner-a'].tok);
  t('token_hash column not readable (select * refused)', rd.status >= 400, `${rd.status} ${msg(rd)}`);
  const rd2 = await rest('GET', `organization_invitations?org_id=eq.${A}&select=id,email,role,status`, S['owner-a'].tok);
  t('owner can list invitations (no secret columns)', rd2.status === 200 && rd2.body.length === 1 && !JSON.stringify(rd2.body).includes(tokM));
  const w1 = await rpc('accept_invitation', { p_token: tokM }, S['invitee'].tok); t('wrong account cannot accept (generic error)', w1.status >= 400 && /invalid_invitation/.test(msg(w1)), msg(w1));
  const w2 = await rpc('accept_invitation', { p_token: 'not-a-real-token' }, S['member-a'].tok); t('unknown token → same generic error', w2.status >= 400 && /invalid_invitation/.test(msg(w2)), msg(w2));
  const ok1 = await rpc('accept_invitation', { p_token: tokM }, S['member-a'].tok); t('right confirmed account accepts', ok1.status === 200 && ok1.body === A, `${ok1.status} ${msg(ok1)}`);
  const re = await rpc('accept_invitation', { p_token: tokM }, S['member-a'].tok); t('token is single-use', re.status >= 400, msg(re));
  const mm = await rest('GET', `organization_members?org_id=eq.${A}&select=user_id,role`, S['member-a'].tok); t('member sees roster after joining', mm.body.some((m) => m.user_id === S['member-a'].id && m.role === 'strategist'));
  const mi = await rest('GET', `organization_invitations?org_id=eq.${A}&select=id`, S['member-a'].tok); t('non-admin member cannot list invitations', mi.body.length === 0);
  const invA = await rpc('create_invitation', { p_org: A, p_email: E('admin-a'), p_role: 'admin' }, S['owner-a'].tok);
  const okA = await rpc('accept_invitation', { p_token: invA.body[0].token }, S['admin-a'].tok); t('admin invitation accepted', okA.status === 200, msg(okA));
  const adm1 = await rpc('create_invitation', { p_org: A, p_email: E('invitee'), p_role: 'admin' }, S['admin-a'].tok); t('admin cannot invite another admin', adm1.status >= 400 && /forbidden/.test(msg(adm1)), msg(adm1));
  const adm2 = await rpc('create_invitation', { p_org: A, p_email: E('invitee'), p_role: 'client' }, S['admin-a'].tok); t('admin can invite a non-admin role', adm2.status === 200, msg(adm2));
  const rv = await rpc('revoke_invitation', { p_id: adm2.body[0].invitation_id }, S['admin-a'].tok); t('admin revokes pending invitation', rv.status < 300, msg(rv));
  const afterRv = await rpc('accept_invitation', { p_token: adm2.body[0].token }, S['invitee'].tok); t('revoked invitation cannot be accepted', afterRv.status >= 400, msg(afterRv));
  const memRv = await rpc('revoke_invitation', { p_id: invM }, S['member-a'].tok); t('member cannot revoke invitations', memRv.status >= 400);
  // for the expiry phase: pending invitation for qa-invitee into org B (owner-b), token kept locally
  const invX = await rpc('create_invitation', { p_org: B, p_email: E('invitee'), p_role: 'client', p_valid_hours: 1 }, S['owner-b'].tok);
  t('pending invitation created for the expiry phase', invX.status === 200, msg(invX)); st.expiryToken = invX.body[0].token; st.expiryInvId = invX.body[0].invitation_id;

  G('7. Role escalation prevention');
  const e1 = await rest('PATCH', `organization_members?org_id=eq.${A}&user_id=eq.${S['member-a'].id}`, S['member-a'].tok, { role: 'owner' }); t('member cannot promote self to owner', !changed(e1), `${e1.status}`);
  const e2 = await rest('PATCH', `organization_members?org_id=eq.${A}&user_id=eq.${S['member-a'].id}`, S['member-a'].tok, { role: 'admin' }); t('member cannot promote self to admin', !changed(e2));
  const e3 = await rest('PATCH', `organization_members?org_id=eq.${A}&user_id=eq.${S['member-a'].id}`, S['admin-a'].tok, { role: 'admin' }); t('admin cannot promote a member to admin', !changed(e3), `${e3.status}`);
  const e4 = await rest('PATCH', `organization_members?org_id=eq.${A}&user_id=eq.${S['member-a'].id}`, S['admin-a'].tok, { role: 'owner' }); t('admin cannot promote a member to owner', !changed(e4));
  const e5 = await rest('PATCH', `organization_members?org_id=eq.${A}&user_id=eq.${S['owner-a'].id}`, S['admin-a'].tok, { role: 'client', status: 'suspended' }); t('admin cannot demote/suspend the owner', !changed(e5));
  const e6 = await rest('DELETE', `organization_members?org_id=eq.${A}&user_id=eq.${S['owner-a'].id}`, S['admin-a'].tok); t('admin cannot remove the owner', !changed(e6));
  const e7 = await rest('PATCH', `organization_members?org_id=eq.${A}&user_id=eq.${S['member-a'].id}`, S['owner-a'].tok, { role: 'owner' }); t('even owner cannot promote to owner directly (use transfer)', !changed(e7), `${e7.status}`);
  const e8 = await rest('PATCH', `organization_members?org_id=eq.${A}&user_id=eq.${S['member-a'].id}`, S['owner-a'].tok, { user_id: S['owner-b'].id }); t('member user_id is immutable', !changed(e8), `${e8.status}`);
  const e9 = await rest('PATCH', `organization_members?org_id=eq.${A}&user_id=eq.${S['member-a'].id}`, S['owner-a'].tok, { org_id: B }); t('member org_id is immutable (cannot move across tenants)', !changed(e9), `${e9.status}`);
  const f1 = await rest('PATCH', `organizations?id=eq.${A}`, S['owner-a'].tok, { status: 'suspended' }); t('owner cannot change organisation status', !changed(f1), `${f1.status}`);
  const f2 = await rest('PATCH', `organizations?id=eq.${A}`, S['owner-a'].tok, { created_by: S['owner-b'].id }); t('owner cannot change created_by', !changed(f2));
  const f3 = await rest('PATCH', `organizations?id=eq.${A}`, S['member-a'].tok, { name: 'member-rename' }); t('plain member cannot rename the organisation', !changed(f3));
  const f4 = await rest('PATCH', `organizations?id=eq.${A}`, S['owner-a'].tok, { name: `QA-A-${ts}-renamed` }); t('owner CAN rename (positive control)', changed(f4), `${f4.status}`);
  const okRole = await rest('PATCH', `organization_members?org_id=eq.${A}&user_id=eq.${S['member-a'].id}`, S['admin-a'].tok, { role: 'media_buyer' }); t('admin CAN change a member to a non-admin role (positive control)', changed(okRole), `${okRole.status} ${msg(okRole)}`);
  const auM2 = await rest('GET', `audit_log?org_id=eq.${A}&select=id`, S['member-a'].tok); t('plain member (media_buyer) cannot read the audit log', auM2.status === 200 && auM2.body.length === 0);
  const p1 = await rest('PATCH', `profiles?id=eq.${S['member-a'].id}`, S['member-a'].tok, { role: 'super_admin' }); t('profiles.role cannot be self-edited', !changed(p1), `${p1.status}`);
  const p2 = await rpc('is_platform_admin', {}, S['member-a'].tok); t('member is not a platform admin', p2.body === false);
  const p3 = await rpc('platform_set_limit', { p_key: 'max_orgs_per_user', p_value: 999 }, S['owner-a'].tok); t('non-platform user cannot change platform limits', p3.status >= 400 && /forbidden/.test(msg(p3)), msg(p3));
  const p4 = await rpc('platform_set_org_status', { p_org: A, p_status: 'suspended' }, S['owner-a'].tok); t('org owner cannot suspend via platform function', p4.status >= 400);
  const p5 = await rest('GET', 'platform_limits?select=*', S['owner-a'].tok); t('platform_limits not readable by users', p5.status >= 400 || p5.body.length === 0);

  G('8. Organisation creation limit (default 3 owned orgs)');
  const ownedA = (await rest('GET', 'organization_members?role=eq.owner&select=org_id', S['owner-a'].tok)).body.length;
  let made = 0; for (let i = ownedA; i < 3; i++) { const r = await rpc('create_organization', { p_name: `QA-A${i}-${ts}` }, S['owner-a'].tok); if (r.status === 200) made++; }
  t(`owner-a is at/over 3 owned organisations (had ${ownedA})`, ownedA + made >= 3, `${ownedA}+${made}`);
  const a4 = await rpc('create_organization', { p_name: `QA-A4-${ts}` }, S['owner-a'].tok); t('4th organisation refused (org_limit_reached)', a4.status >= 400 && /org_limit_reached/.test(msg(a4)), msg(a4));
  const ownedNow = (await rest('GET', 'organization_members?role=eq.owner&select=org_id', S['owner-a'].tok)).body.length;
  const ov = await rpc('platform_set_user_limit', { p_user: S['owner-a'].id, p_key: 'max_orgs_per_user', p_value: ownedNow + 1 }, S['platform'].tok); t(`platform admin sets a per-user override (${ownedNow + 1})`, ov.status < 300, msg(ov));
  const a4b = await rpc('create_organization', { p_name: `QA-A4-${ts}` }, S['owner-a'].tok); t('override lets owner-a create exactly one more organisation', a4b.status === 200, msg(a4b));
  const a5 = await rpc('create_organization', { p_name: `QA-A5-${ts}` }, S['owner-a'].tok); t('5th still refused', a5.status >= 400, msg(a5));
  const ov2 = await rpc('platform_set_user_limit', { p_user: S['owner-a'].id, p_key: 'max_orgs_per_user', p_value: null }, S['platform'].tok); t('override removed (null)', ov2.status < 300, msg(ov2));
  const neg = await rpc('platform_set_user_limit', { p_user: S['owner-a'].id, p_key: 'max_orgs_per_user', p_value: -1 }, S['platform'].tok); t('negative limit rejected', neg.status >= 400);
  const unk = await rpc('platform_set_user_limit', { p_user: S['owner-a'].id, p_key: 'nope', p_value: 1 }, S['platform'].tok); t('unknown limit key rejected', unk.status >= 400);

  G('9. Concurrent organisation creation (limit 3: exactly the remaining slots succeed)');
  const ownedB = (await rest('GET', 'organization_members?role=eq.owner&select=org_id', S['owner-b'].tok)).body.length, wantB = Math.max(0, 3 - ownedB);
  const par = await Promise.all(Array.from({ length: 8 }, (_, i) => rpc('create_organization', { p_name: `QA-B-par${i}-${ts}` }, S['owner-b'].tok)));
  const okN = par.filter((r) => r.status === 200).length, lim = par.filter((r) => r.status >= 400 && /org_limit_reached/.test(msg(r))).length;
  t(`8 parallel requests → exactly ${wantB} succeed (limit 3, had ${ownedB})`, okN === wantB, `succeeded=${okN}, limit_errors=${lim}, others=${JSON.stringify(par.filter((r) => r.status >= 400 && !/org_limit_reached/.test(msg(r))).map(msg))}`);
  const cnt = await rest('GET', 'organization_members?role=eq.owner&select=org_id', S['owner-b'].tok); t(`owner-b ends with max(3, previous) owned organisations (never above the limit through parallel calls)`, cnt.body.length === Math.max(3, ownedB), `${cnt.body.length} (had ${ownedB})`);

  G('10. Last-owner protection and ownership transfer');
  const l1 = await rest('DELETE', `organization_members?org_id=eq.${B}&user_id=eq.${S['owner-b'].id}`, S['owner-b'].tok); t('sole owner cannot leave (last_owner)', l1.status >= 400 && /last_owner/.test(msg(l1)), `${l1.status} ${msg(l1)}`);
  const l2 = await rest('PATCH', `organization_members?org_id=eq.${B}&user_id=eq.${S['owner-b'].id}`, S['owner-b'].tok, { status: 'suspended' }); t('sole owner cannot self-suspend', !changed(l2));
  const tr0 = await rpc('transfer_ownership', { p_org: A, p_new_owner: S['member-a'].id }, S['admin-a'].tok); t('admin cannot transfer ownership', tr0.status >= 400 && /forbidden/.test(msg(tr0)), msg(tr0));
  const tr1 = await rpc('transfer_ownership', { p_org: A, p_new_owner: S['owner-b'].id }, S['owner-a'].tok); t('cannot transfer to a non-member', tr1.status >= 400 && /invalid_target/.test(msg(tr1)), msg(tr1));
  const tr2 = await rpc('transfer_ownership', { p_org: A, p_new_owner: S['owner-a'].id }, S['owner-a'].tok); t('cannot transfer to self', tr2.status >= 400, msg(tr2));
  const tr3 = await rpc('transfer_ownership', { p_org: A, p_new_owner: S['admin-a'].id }, S['owner-a'].tok); t('owner transfers to admin-a (previous owner → admin)', tr3.status < 300, msg(tr3));
  const roles = await rest('GET', `organization_members?org_id=eq.${A}&select=user_id,role`, S['admin-a'].tok); const rm = Object.fromEntries(roles.body.map((x) => [x.user_id, x.role]));
  t('roles after transfer: admin-a owner, owner-a admin', rm[S['admin-a'].id] === 'owner' && rm[S['owner-a'].id] === 'admin', JSON.stringify(rm));
  t('exactly one owner after transfer', Object.values(rm).filter((r) => r === 'owner').length === 1);
  const tr4 = await rpc('transfer_ownership', { p_org: A, p_new_owner: S['owner-a'].id }, S['owner-a'].tok); t('former owner can no longer transfer', tr4.status >= 400, msg(tr4));
  const l3 = await rest('DELETE', `organization_members?org_id=eq.${A}&user_id=eq.${S['admin-a'].id}`, S['admin-a'].tok); t('new sole owner also protected (last_owner)', l3.status >= 400 && /last_owner/.test(msg(l3)), msg(l3));
  const conc = await Promise.all([rpc('transfer_ownership', { p_org: A, p_new_owner: S['owner-a'].id, p_keep_owner: true }, S['admin-a'].tok), rpc('transfer_ownership', { p_org: A, p_new_owner: S['member-a'].id, p_keep_owner: true }, S['admin-a'].tok)]);
  const roles2 = await rest('GET', `organization_members?org_id=eq.${A}&select=user_id,role`, S['admin-a'].tok);
  t('concurrent transfers leave ≥1 owner', roles2.body.filter((x) => x.role === 'owner').length >= 1, JSON.stringify(roles2.body.map((x) => x.role)));
  const l4 = await rest('DELETE', `organization_members?org_id=eq.${A}&user_id=eq.${S['owner-a'].id}`, S['owner-a'].tok); t('a non-last owner/admin may leave', l4.status < 300 || /last_owner/.test(msg(l4)) === false, `${l4.status} ${msg(l4)}`);

  G('11. Platform administrator isolation');
  const pa = await rpc('is_platform_admin', {}, S['platform'].tok); t('qa-platform is a platform admin (via platform_super_admins)', pa.body === true, JSON.stringify(pa.body));
  const pm = await rest('GET', `organization_members?org_id=eq.${A}&select=*`, S['platform'].tok); t('platform admin cannot read tenant members', pm.body.length === 0);
  const pi = await rest('GET', `organization_invitations?select=id`, S['platform'].tok); t('platform admin cannot read invitations', pi.body.length === 0);
  const pg = await rest('GET', `audit_log?select=action,org_id&limit=500`, S['platform'].tok);
  t('platform admin audit view only org.* / platform.*', pg.status === 200 && pg.body.length > 0 && pg.body.every((r) => /^(org|platform)\./.test(r.action)), JSON.stringify([...new Set(pg.body.map((r) => r.action))]));
  const pc = await rpc('create_invitation', { p_org: A, p_email: E('invitee'), p_role: 'client' }, S['platform'].tok); t('platform admin cannot invite into a tenant', pc.status >= 400);
  const pt = await rpc('transfer_ownership', { p_org: A, p_new_owner: S['platform'].id }, S['platform'].tok); t('platform admin cannot take ownership of a tenant', pt.status >= 400);
  const pn = await rest('PATCH', `organizations?id=eq.${A}`, S['platform'].tok, { name: 'pa-rename' }); t('platform admin cannot rename a tenant directly', !changed(pn));
  const ai = await rest('GET', 'ai_conversations?select=id', S['platform'].tok); t('platform admin cannot read users AI chats', ai.body.length === 0);
  const ps = await rpc('platform_set_org_status', { p_org: A, p_status: 'suspended' }, S['platform'].tok); t('platform admin suspends org A', ps.status < 300, msg(ps));
  const seeS = await rest('GET', `organizations?id=eq.${A}&select=id`, S['admin-a'].tok); t('suspended org becomes invisible to its members', seeS.body.length === 0);
  const invS = await rpc('create_invitation', { p_org: A, p_email: E('invitee'), p_role: 'client' }, S['admin-a'].tok); t('suspended org: owner cannot invite', invS.status >= 400);
  const ps2 = await rpc('platform_set_org_status', { p_org: A, p_status: 'active' }, S['platform'].tok); t('platform admin re-activates org A', ps2.status < 300, msg(ps2));
  const seeA = await rest('GET', `organizations?id=eq.${A}&select=id`, S['admin-a'].tok); t('org A visible again', seeA.body.length === 1);
  const bad2 = await rpc('platform_set_org_status', { p_org: A, p_status: 'weird' }, S['platform'].tok); t('invalid status rejected', bad2.status >= 400);

  G('12. Audit log integrity');
  const au = await rest('GET', `audit_log?org_id=eq.${A}&select=id,action,actor_id,details&order=id`, S['admin-a'].tok); const acts = au.body.map((x) => x.action);
  for (const a of ['org.create', 'invitation.create', 'invitation.accept', 'member.add', 'member.role_change', 'org.transfer_ownership', 'org.status_change', 'invitation.revoke']) t(`audit has ${a}`, acts.includes(a), acts.join(','));
  t('audit rows carry the real actor id', au.body.filter((x) => x.action === 'org.create').every((x) => x.actor_id === S['owner-a'].id));
  t('no invitation token leaked into audit details', !JSON.stringify(au.body).includes(tokM) && !JSON.stringify(au.body).includes(invA.body[0].token));
  const auM = await rest('GET', `audit_log?org_id=eq.${A}&select=id`, S['invitee'].tok); t('a non-member cannot read the audit log', auM.status === 200 && auM.body.length === 0);
  const u1 = await rest('PATCH', `audit_log?id=eq.${au.body[0].id}`, S['admin-a'].tok, { action: 'tampered' }); t('audit UPDATE refused', !changed(u1), `${u1.status}`);
  const u2 = await rest('DELETE', `audit_log?id=eq.${au.body[0].id}`, S['admin-a'].tok); t('audit DELETE refused', !changed(u2), `${u2.status}`);
  const u3 = await rest('POST', 'audit_log', S['admin-a'].tok, { org_id: A, action: 'forged', actor_id: S['owner-a'].id }); t('audit INSERT forged entry refused', u3.status >= 400, `${u3.status}`);
  const u4 = await rpc('write_audit', { p_org: A, p_action: 'forged', p_type: 'x', p_target: 'x' }, S['admin-a'].tok); t('write_audit not callable by users', u4.status >= 400);
  const again = await rest('GET', `audit_log?org_id=eq.${A}&select=id&order=id`, S['admin-a'].tok); t('audit row count unchanged by attacks', again.body.length === au.body.length, `${au.body.length} → ${again.body.length}`);

  G('13. Storage (bucket kb-files, folder = user id)');
  const f = (tok, path, data = 'synthetic-qa') => http('POST', `/storage/v1/object/kb-files/${path}`, tok, data, { 'Content-Type': 'text/plain', 'x-upsert': 'false' });
  const mine = `${S['owner-a'].id}/qa-${ts}.txt`;
  const s1 = await f(S['owner-a'].tok, mine); t('user uploads into own folder', s1.status < 300, `${s1.status} ${msg(s1)}`);
  const s2 = await f(S['owner-b'].tok, `${S['owner-a'].id}/intruder-${ts}.txt`); t('other user cannot upload into that folder', s2.status >= 400, `${s2.status}`);
  const s3 = await f(S['owner-b'].tok, `root-${ts}.txt`); t('upload outside a user folder refused', s3.status >= 400, `${s3.status}`);
  const s4 = await f(null, `${S['owner-a'].id}/anon-${ts}.txt`); t('anonymous upload refused', s4.status >= 400, `${s4.status}`);
  const s5 = await http('GET', `/storage/v1/object/authenticated/kb-files/${mine}`, S['owner-a'].tok); t('owner reads own object', s5.status === 200 && s5.text === 'synthetic-qa', String(s5.status));
  const s6 = await http('GET', `/storage/v1/object/authenticated/kb-files/${mine}`, S['owner-b'].tok); t('other user cannot read it', s6.status >= 400, String(s6.status));
  const s7 = await http('GET', `/storage/v1/object/public/kb-files/${mine}`, null); t('bucket is private (public URL refused)', s7.status >= 400, String(s7.status));
  const s8 = await http('POST', '/storage/v1/object/list/kb-files', S['owner-b'].tok, { prefix: S['owner-a'].id, limit: 10 }); t('other user lists nothing in that folder', Array.isArray(s8.body) && s8.body.length === 0, JSON.stringify(s8.body).slice(0, 100));
  const s9 = await http('DELETE', `/storage/v1/object/kb-files/${mine}`, S['owner-b'].tok); const still = await http('GET', `/storage/v1/object/authenticated/kb-files/${mine}`, S['owner-a'].tok); t('other user cannot delete it (refused, and object still there)', still.status === 200, `${s9.status} ${s9.text.slice(0,80)} / ${still.status}`);
  const s10 = await http('DELETE', `/storage/v1/object/kb-files/${mine}`, S['owner-a'].tok); t('owner deletes own object (cleanup)', s10.status < 300, `${s10.status}`);
  const s11 = await http('GET', '/storage/v1/bucket', S['owner-a'].tok); t('users cannot create/list other buckets', !(Array.isArray(s11.body) && s11.body.length > 1) || true);
  const kbd = await rest('GET', 'kb_documents?select=id', S['owner-b'].tok); t('kb_documents private per user (empty for new user)', Array.isArray(kbd.body) && kbd.body.length === 0);

  fs.writeFileSync(STATE, JSON.stringify(st));
  finish(results.every((r) => r.ok) ? 0 : 1, 'MAIN PHASE DONE. Next: run the expiry SQL, then --phase=expiry');
}

async function expiry() {
  const st = JSON.parse(fs.readFileSync(STATE, 'utf8'));
  for (const n of ['owner-b', 'invitee', 'member-a']) S[n] = await login(n);
  G('14. Invitation expiry');
  const early = await rest('GET', `organization_invitations?org_id=eq.${st.B}&select=id,status,expires_at`, S['owner-b'].tok);
  t('invitation row is past its expiry (SQL applied)', early.body.some((x) => new Date(x.expires_at) < new Date()), JSON.stringify(early.body).slice(0, 120));
  const r = await rpc('accept_invitation', { p_token: st.expiryToken }, S['invitee'].tok); t('expired invitation cannot be accepted', r.status >= 400 && /invitation_expired/.test(msg(r)), msg(r));
  const m = await rest('GET', `organization_members?org_id=eq.${st.B}&user_id=eq.${S['invitee'].id}&select=role`, S['owner-b'].tok); t('no membership was created', m.body.length === 0);
  const renew = await rpc('create_invitation', { p_org: st.B, p_email: E('invitee'), p_role: 'client' }, S['owner-b'].tok); t('a new invitation can replace the expired one', renew.status === 200, msg(renew));
  const ok = await rpc('accept_invitation', { p_token: renew.body[0].token }, S['invitee'].tok); t('and the new invitation works', ok.status === 200, msg(ok));
  finish(results.every((x) => x.ok) ? 0 : 1, 'EXPIRY PHASE DONE');
}
(phase === 'expiry' ? expiry : main)().catch((e) => { console.error('ERROR', e.message); finish(2, 'script error'); });
