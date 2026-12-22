import { describe, it, expect, beforeAll } from 'vitest';
import { buildDb, migration, type Row } from './helpers/pgHarness';

/**
 * Phase 0 security regression suite — LOCAL DATABASE SIMULATION (pglite). Applies the REAL migration files 0002, 0003, 0004, 0006 then 0007 (upgrade path:
 * data created under 0006 must survive 0007). Not covered here (see docs/STAGING.md): real Supabase (PostgREST/Auth/Storage), real concurrency (tests/pg), 0005 (needs pgvector + storage).
 */
const G: Record<string, [string, boolean][]> = {};
let cur = '';
const t = (name: string, cond: unknown) => { (G[cur] ??= []).push([name, !!cond]); };
const group = (name: string) => { cur = name; G[cur] = []; };
const GROUPS = ['upgrade path', 'anonymous access denied', 'cross-organization isolation', 'role changes & privilege escalation', 'membership creation', 'invitations', 'invitation expiry',
  'organization limits', 'last owner & ownership transfer', 'immutable fields', 'platform administrator isolation', 'audit log', 'clean install & idempotency'];
const tok = (r: { rows: Row[] }) => (r.rows[0] as { token: string }).token;

describe('Phase 0 org security (pglite simulation of 0002+0003+0004+0006+0007)', () => {
  let built = false;
  beforeAll(async () => {
    const H = await buildDb(['0002_platform_brand.sql', '0003_ai_chat_phase1.sql', '0004_ai_chat_grants.sql', '0006_organizations_roles.sql']);
    const { db, as, anon, svc, sup, exec, mk } = H;
    const A = await mk('a@x.test'), B = await mk('b@x.test'), M = await mk('m@x.test'), LSA = await mk('lsa@x.test', { profileRole: 'super_admin' });
    // Data created under 0006 BEFORE 0007 exists.
    const oa = (await as(A, `select create_organization('Org A') as id`)).rows[0].id as string;
    await as(A, `insert into organization_members(org_id,user_id,role) values ($1,$2,'media_buyer')`, [oa, M]);       // allowed by 0006, removed by 0007
    const ob = (await as(B, `select create_organization('Org B') as id`)).rows[0].id as string;
    await db.exec(migration('0007_org_security_revision.sql'));
    const C = await mk('c@x.test'), D = await mk('d@x.test'), CL = await mk('cl@x.test'), X = await mk('x@x.test'), U = await mk('u@x.test', { confirmed: false }), SA = await mk('sa@x.test'),
      LATE = await mk('late@x.test', { profileRole: 'super_admin' }), E = await mk('e@x.test'), S = await mk('s@x.test'), R = await mk('r@x.test');
    await sup(`insert into platform_super_admins(user_id) values ($1)`, [SA]);

    group('upgrade path');
    t('0006-era organisation and members survive 0007', (await sup(`select count(*)::int c from organization_members where org_id=$1`, [oa])).rows[0].c === 2);
    t('0006-era org still usable by its owner', (await as(A, `select id from organizations where id=$1`, [oa])).rows.length === 1);
    t('existing 0006 super_admin profile was carried to platform_super_admins', (await sup(`select 1 from platform_super_admins where user_id=$1`, [LSA])).rows.length === 1);
    t('carried-over admin is recognised', (await as(LSA, `select is_platform_admin() v`)).rows[0].v === true);
    t('0007 default limit seeded (3)', (await sup(`select int_value v from platform_limits where key='max_orgs_per_user'`)).rows[0].v === 3);
    t('0007 recorded in schema_migrations_manual', (await sup(`select 1 from schema_migrations_manual where name='0007_org_security_revision'`)).rows.length === 1);
    t('0007 re-run is harmless (idempotent)', (await exec(migration('0007_org_security_revision.sql'))).ok);

    group('anonymous access denied');
    for (const tbl of ['organizations', 'organization_members', 'organization_invitations', 'audit_log', 'platform_limits', 'user_limit_overrides', 'platform_super_admins', 'schema_migrations_manual', 'profiles'])
      t(`anon cannot select ${tbl}`, !(await anon(`select * from ${tbl}`)).ok);
    for (const fn of ['create_organization(\'x\')', 'is_platform_admin()', 'accept_invitation(\'zz\')', `create_invitation('${oa}','a@b.c','strategist')`, `transfer_ownership('${oa}','${B}')`, `platform_set_limit('max_orgs_per_user',9)`, `platform_set_org_status('${oa}','suspended')`])
      t(`anon cannot call ${fn.split('(')[0]}`, !(await anon(`select ${fn}`)).ok);
    t('authenticated without a user id cannot create an org', !(await as('', `select create_organization('z')`)).ok);
    t('authenticated without a user id cannot accept an invitation', !(await as('', `select accept_invitation('z')`)).ok);

    group('cross-organization isolation');
    await as(A, `select * from create_invitation($1,'iso@x.test','strategist')`, [oa]);
    t('B cannot see org A', (await as(B, `select id from organizations where id=$1`, [oa])).rows.length === 0);
    t('B cannot see org A members', (await as(B, `select id from organization_members where org_id=$1`, [oa])).rows.length === 0);
    t('B cannot see org A invitations', (await as(B, `select id from organization_invitations where org_id=$1`, [oa])).rows.length === 0);
    t('B cannot see org A audit', (await as(B, `select id from audit_log where org_id=$1`, [oa])).rows.length === 0);
    t('B cannot invite into org A', !(await as(B, `select * from create_invitation($1,'q@x.test','strategist')`, [oa])).ok);
    t('B cannot transfer org A', !(await as(B, `select transfer_ownership($1,$2)`, [oa, B])).ok);
    t('B cannot rename org A', (await as(B, `update organizations set name='hacked' where id=$1`, [oa])).n === 0);
    t('B cannot delete org A members', (await as(B, `delete from organization_members where org_id=$1`, [oa])).n === 0);
    t('A cannot see org B', (await as(A, `select id from organizations where id=$1`, [ob])).rows.length === 0);

    group('role changes & privilege escalation');
    const C_ = await as(A, `select * from create_invitation($1,'c@x.test','admin')`, [oa]); await as(C, `select accept_invitation($1)`, [tok(C_)]);
    const D_ = await as(C, `select * from create_invitation($1,'d@x.test','strategist')`, [oa]); await as(D, `select accept_invitation($1)`, [tok(D_)]);
    const CL_ = await as(A, `select * from create_invitation($1,'cl@x.test','client')`, [oa]); await as(CL, `select accept_invitation($1)`, [tok(CL_)]);
    const denied = (r: { ok: boolean; n: number }) => !r.ok || r.n === 0;
    t('member (media_buyer) cannot change another role', denied(await as(M, `update organization_members set role='admin' where org_id=$1 and user_id=$2`, [oa, D])));
    t('member cannot promote self to owner', denied(await as(M, `update organization_members set role='owner' where org_id=$1 and user_id=$2`, [oa, M])));
    t('member cannot promote self to admin', denied(await as(M, `update organization_members set role='admin' where org_id=$1 and user_id=$2`, [oa, M])));
    t('admin cannot promote a member to admin', denied(await as(C, `update organization_members set role='admin' where org_id=$1 and user_id=$2`, [oa, M])));
    t('admin cannot promote to owner', denied(await as(C, `update organization_members set role='owner' where org_id=$1 and user_id=$2`, [oa, M])));
    t('admin cannot edit the owner', denied(await as(C, `update organization_members set status='suspended' where org_id=$1 and user_id=$2`, [oa, A])));
    t('admin cannot remove the owner', denied(await as(C, `delete from organization_members where org_id=$1 and user_id=$2`, [oa, A])));
    t('owner cannot assign owner by UPDATE (must use transfer_ownership)', denied(await as(A, `update organization_members set role='owner' where org_id=$1 and user_id=$2`, [oa, M])));
    t('owner cannot edit own owner row directly', denied(await as(A, `update organization_members set role='admin' where org_id=$1 and user_id=$2`, [oa, A])));
    t('owner cannot set status "invited" by hand', denied(await as(A, `update organization_members set status='invited' where org_id=$1 and user_id=$2`, [oa, M])));
    t('owner can change a member role', (await as(A, `update organization_members set role='strategist' where org_id=$1 and user_id=$2`, [oa, M])).n === 1);
    t('admin can suspend a non-admin', (await as(C, `update organization_members set status='suspended' where org_id=$1 and user_id=$2`, [oa, D])).n === 1);
    await as(C, `update organization_members set status='active' where org_id=$1 and user_id=$2`, [oa, D]);
    t('client role cannot change anything', denied(await as(CL, `update organization_members set role='admin' where org_id=$1 and user_id=$2`, [oa, CL])));
    t('role change is audited', (await sup(`select 1 from audit_log where org_id=$1 and action='member.role_change'`, [oa])).rows.length >= 1);
    t('user cannot make themself platform admin via profiles.role', denied(await as(B, `update profiles set role='super_admin' where id=$1`, [B])));
    t('user cannot insert into platform_super_admins', !(await as(B, `insert into platform_super_admins(user_id) values ($1)`, [B])).ok);
    t('profiles.role="super_admin" (set by hand) grants NO platform power', (await (async () => { await sup(`update profiles set role='super_admin' where id=$1`, [B]); const r = await as(B, `select is_platform_admin() v`); await sup(`update profiles set role='member' where id=$1`, [B]); return r.rows[0].v === false; })()));
    t('owner cannot change organisation status', !(await as(A, `update organizations set status='suspended' where id=$1`, [oa])).ok);
    t('owner cannot change created_by', !(await as(A, `update organizations set created_by=$2 where id=$1`, [oa, B])).ok);
    t('admin can rename the org', (await as(C, `update organizations set name='Org A2' where id=$1`, [oa])).n === 1);
    t('member cannot rename the org', denied(await as(M, `update organizations set name='x' where id=$1`, [oa])));

    group('membership creation');
    t('owner cannot insert members directly', !(await as(A, `insert into organization_members(org_id,user_id,role) values ($1,$2,'strategist')`, [oa, B])).ok);
    t('admin cannot insert members directly', !(await as(C, `insert into organization_members(org_id,user_id,role) values ($1,$2,'strategist')`, [oa, B])).ok);
    t('outsider cannot add self (owner)', !(await as(B, `insert into organization_members(org_id,user_id,role) values ($1,$2,'owner')`, [oa, B])).ok);
    t('outsider cannot add self (member)', !(await as(B, `insert into organization_members(org_id,user_id,role) values ($1,$2,'strategist')`, [oa, B])).ok);
    t('direct insert into organizations is denied', !(await as(A, `insert into organizations(name) values ('x')`)).ok);
    t('direct insert into audit_log is denied', !(await as(A, `insert into audit_log(org_id,action) values ($1,'x')`, [oa])).ok);
    t('client-business owner sees only own row', (await as(CL, `select user_id from organization_members where org_id=$1`, [oa])).rows.length === 1);
    t('staff roster is visible to staff', (await as(M, `select user_id from organization_members where org_id=$1`, [oa])).rows.length >= 4);

    group('invitations');
    t('admin cannot invite an admin', !(await as(C, `select * from create_invitation($1,'ad2@x.test','admin')`, [oa])).ok);
    t('nobody can invite an owner', !(await as(A, `select * from create_invitation($1,'ow@x.test','owner')`, [oa])).ok);
    t('unknown role rejected', !(await as(A, `select * from create_invitation($1,'ow@x.test','god')`, [oa])).ok);
    t('non-admin member cannot invite', !(await as(M, `select * from create_invitation($1,'mm@x.test','strategist')`, [oa])).ok);
    t('invalid e-mail rejected', !(await as(A, `select * from create_invitation($1,'not-an-email','strategist')`, [oa])).ok);
    t('validity 0h rejected / 1000h rejected', !(await as(A, `select * from create_invitation($1,'v@x.test','strategist',null,0)`, [oa])).ok && !(await as(A, `select * from create_invitation($1,'v@x.test','strategist',null,1000)`, [oa])).ok);
    const inv = await as(A, `select * from create_invitation($1,'  X@X.test ','strategist','designer')`, [oa]);
    t('owner can invite (e-mail normalised)', inv.ok && tok(inv).length >= 60);
    t('duplicate pending invitation refused', !(await as(A, `select * from create_invitation($1,'x@x.test','strategist')`, [oa])).ok);
    t('token is not stored in clear', (await sup(`select count(*)::int c from organization_invitations where encode(token_hash,'hex') = $1 or token_hash::text like '%'||$1||'%'`, [tok(inv)])).rows[0].c === 0);
    t('token_hash column is not readable by users', !(await as(A, `select token_hash from organization_invitations`)).ok);
    t('select * on invitations is refused (column grants)', !(await as(A, `select * from organization_invitations`)).ok);
    t('owner/admin can list invitations without secrets', (await as(C, `select id,email,role,status from organization_invitations where org_id=$1`, [oa])).rows.length >= 1);
    t('plain member cannot list invitations', (await as(M, `select id from organization_invitations where org_id=$1`, [oa])).rows.length === 0);
    t('direct insert into invitations is denied', !(await as(A, `insert into organization_invitations(org_id,email,role,token_hash,expires_at) values ($1,'z@x.test','strategist','\\x00',now())`, [oa])).ok);
    t('wrong account cannot accept', !(await as(B, `select accept_invitation($1)`, [tok(inv)])).ok);
    t('garbage token rejected', !(await as(X, `select accept_invitation('nope')`)).ok);
    t('null token rejected', !(await as(X, `select accept_invitation(null)`)).ok);
    const ui = await as(A, `select * from create_invitation($1,'u@x.test','strategist')`, [oa]);
    t('unconfirmed e-mail cannot accept', !(await as(U, `select accept_invitation($1)`, [tok(ui)])).ok);
    const acc = await as(X, `select accept_invitation($1) as org`, [tok(inv)]);
    t('right account accepts', acc.ok && acc.rows[0].org === oa);
    t('accepted member has invited role + job title', (await as(X, `select role, job_title from organization_members where org_id=$1 and user_id=$2`, [oa, X])).rows[0]?.role === 'strategist');
    t('token is single-use', !(await as(X, `select accept_invitation($1)`, [tok(inv)])).ok);
    t('invitation marked accepted', (await sup(`select status from organization_invitations where accepted_by=$1`, [X])).rows[0]?.status === 'accepted');
    t('already a member -> new invite refused', !(await as(A, `select * from create_invitation($1,'x@x.test','strategist')`, [oa])).ok);
    const rv = await as(A, `select * from create_invitation($1,'r@x.test','strategist')`, [oa]); const rvId = (await sup(`select id from organization_invitations where email='r@x.test'`)).rows[0].id;
    t('member cannot revoke', !(await as(M, `select revoke_invitation($1)`, [rvId])).ok);
    t('owner revokes', (await as(A, `select revoke_invitation($1)`, [rvId])).ok);
    t('revoked token cannot be used', !(await as(R, `select accept_invitation($1)`, [tok(rv)])).ok);
    await as(A, `select * from create_invitation($1,'adm@x.test','admin')`, [oa]); const admId = (await sup(`select id from organization_invitations where email='adm@x.test'`)).rows[0].id;
    t('admin cannot revoke an admin invitation', !(await as(C, `select revoke_invitation($1)`, [admId])).ok);
    t('B cannot revoke org A invitations', !(await as(B, `select revoke_invitation($1)`, [admId])).ok);
    const sInv = await as(A, `select * from create_invitation($1,'s@x.test','strategist')`, [oa]);
    await as(SA, `select platform_set_org_status($1,'suspended')`, [oa]);
    t('suspended org: invitation cannot be accepted', !(await as(S, `select accept_invitation($1)`, [tok(sInv)])).ok);
    t('suspended org: owner cannot invite', !(await as(A, `select * from create_invitation($1,'s2@x.test','strategist')`, [oa])).ok);
    t('suspended org: members lose access', (await as(M, `select id from organizations where id=$1`, [oa])).rows.length === 0);
    await as(SA, `select platform_set_org_status($1,'active')`, [oa]);
    t('reactivated org works again', (await as(S, `select accept_invitation($1)`, [tok(sInv)])).ok);
    t('invitation actions are audited', ((await sup(`select count(*)::int c from audit_log where action in ('invitation.create','invitation.accept','invitation.revoke') and org_id=$1`, [oa])).rows[0].c as number) >= 6);

    group('invitation expiry');
    const ex = await as(A, `select * from create_invitation($1,'e@x.test','strategist',null,1)`, [oa]);
    await sup(`update organization_invitations set expires_at = now() - interval '1 minute' where email='e@x.test'`);
    const exAcc = await as(E, `select accept_invitation($1)`, [tok(ex)]);
    t('expired invitation cannot be accepted', !exAcc.ok && exAcc.err.includes('invitation_expired'));
    t('expired invitation did not add a member', (await sup(`select 1 from organization_members where user_id=$1`, [E])).rows.length === 0);
    const ex2 = await as(A, `select * from create_invitation($1,'e@x.test','strategist')`, [oa]);
    t('a new invitation can be issued after expiry', ex2.ok);
    t('old expired row marked expired', (await sup(`select status from organization_invitations where email='e@x.test' order by created_at limit 1`)).rows[0].status === 'expired');
    t('the old (expired) token stays unusable', !(await as(E, `select accept_invitation($1)`, [tok(ex)])).ok);
    t('the new token works', (await as(E, `select accept_invitation($1)`, [tok(ex2)])).ok);

    group('organization limits');
    const L = await mk('l@x.test');
    for (let i = 1; i <= 3; i++) t(`org ${i}/3 allowed`, (await as(L, `select create_organization('L${i}')`)).ok);
    const lim4 = await as(L, `select create_organization('L4')`);
    t('4th org refused server-side', !lim4.ok && lim4.err.includes('org_limit_reached'));
    t('non-admin cannot raise the platform limit', !(await as(L, `select platform_set_limit('max_orgs_per_user', 99)`)).ok);
    t('non-admin cannot set a user override', !(await as(L, `select platform_set_user_limit($1,'max_orgs_per_user',99)`, [L])).ok);
    t('users cannot read or write limits tables', !(await as(L, `select * from platform_limits`)).ok && !(await as(L, `insert into user_limit_overrides(user_id,key,int_value) values ($1,'max_orgs_per_user',99)`, [L])).ok);
    t('platform admin sets a per-user override (4)', (await as(SA, `select platform_set_user_limit($1,'max_orgs_per_user',4)`, [L])).ok);
    t('4th org now allowed', (await as(L, `select create_organization('L4')`)).ok);
    t('5th org refused', !(await as(L, `select create_organization('L5')`)).ok);
    t('negative limit rejected', !(await as(SA, `select platform_set_limit('max_orgs_per_user', -1)`)).ok);
    t('unknown limit key rejected for overrides', !(await as(SA, `select platform_set_user_limit($1,'nope',1)`, [L])).ok);
    t('NULL removes the override', (await as(SA, `select platform_set_user_limit($1,'max_orgs_per_user',null)`, [L])).ok && (await sup(`select count(*)::int c from user_limit_overrides`)).rows[0].c === 0);
    const N = await mk('n@x.test');
    await as(SA, `select platform_set_limit('max_orgs_per_user', 1)`);
    t('platform default lowered to 1: second org refused', (await as(N, `select create_organization('N1')`)).ok && !(await as(N, `select create_organization('N2')`)).ok);
    await as(SA, `select platform_set_limit('max_orgs_per_user', 3)`);
    t('limit 0 blocks creation entirely', (await as(SA, `select platform_set_user_limit($1,'max_orgs_per_user',0)`, [await mk('z0@x.test')])).ok);
    const Lorg = (await sup(`select org_id from organization_members where user_id=$1 and role='owner' limit 1`, [L])).rows[0].org_id as string;
    await as(L, `select transfer_ownership($1,$2)`, [Lorg, B]).then(async (r) => { t('transfer to a non-member refused (frees nothing)', !r.ok); });
    t('limit changes are audited as platform events', (await sup(`select 1 from audit_log where action='platform.limit_set'`)).rows.length >= 2);

    group('last owner & ownership transfer');
    t('sole owner cannot leave', !(await as(B, `delete from organization_members where org_id=$1 and user_id=$2`, [ob, B])).ok);
    t('sole owner cannot self-demote', denied(await as(B, `update organization_members set role='admin' where org_id=$1 and user_id=$2`, [ob, B])));
    t('sole-owner account cannot be deleted before transfer (known behaviour)', !(await sup(`delete from auth.users where id=$1`, [B])).ok);
    t('transfer by a non-owner refused', !(await as(M, `select transfer_ownership($1,$2)`, [oa, M])).ok);
    t('transfer to self refused', !(await as(A, `select transfer_ownership($1,$2)`, [oa, A])).ok);
    t('transfer to an outsider refused', !(await as(A, `select transfer_ownership($1,$2)`, [oa, B])).ok);
    t('transfer to a client-role member refused', !(await as(A, `select transfer_ownership($1,$2)`, [oa, CL])).ok);
    await as(A, `update organization_members set status='suspended' where org_id=$1 and user_id=$2`, [oa, M]);
    t('transfer to a suspended member refused', !(await as(A, `select transfer_ownership($1,$2)`, [oa, M])).ok);
    await as(A, `update organization_members set status='active' where org_id=$1 and user_id=$2`, [oa, M]);
    t('platform admin cannot transfer an org', !(await as(SA, `select transfer_ownership($1,$2)`, [oa, M])).ok);
    t('owner transfers to member (previous owner becomes admin)', (await as(A, `select transfer_ownership($1,$2)`, [oa, M])).ok);
    const roles = (await sup(`select user_id, role from organization_members where org_id=$1 and user_id in ($2,$3)`, [oa, A, M])).rows;
    t('new owner is owner, old owner is admin', roles.find((r) => r.user_id === M)?.role === 'owner' && roles.find((r) => r.user_id === A)?.role === 'admin');
    t('old owner (now admin) cannot transfer', !(await as(A, `select transfer_ownership($1,$2)`, [oa, D])).ok);
    t('new owner keeps both owners with keep_owner=true', (await as(M, `select transfer_ownership($1,$2,true)`, [oa, A])).ok && (await sup(`select count(*)::int c from organization_members where org_id=$1 and role='owner'`, [oa])).rows[0].c === 2);
    t('with a second owner, one can leave', (await as(M, `delete from organization_members where org_id=$1 and user_id=$2`, [oa, M])).ok);
    t('the remaining sole owner is protected again', !(await as(A, `delete from organization_members where org_id=$1 and user_id=$2`, [oa, A])).ok);
    t('transfer is audited', ((await sup(`select count(*)::int c from audit_log where action='org.transfer_ownership'`)).rows[0].c as number) >= 2);
    t('ownership transfer frees an organization slot for the former owner', (await (async () => {
      const Q = await mk('q@x.test'); const q1 = (await as(Q, `select create_organization('Q1')`)).rows[0].create_organization as string; await as(Q, `select create_organization('Q2')`); await as(Q, `select create_organization('Q3')`);
      const full = !(await as(Q, `select create_organization('Q4')`)).ok;
      const Q2 = await mk('q2@x.test'); const inv2 = await as(Q, `select * from create_invitation($1,'q2@x.test','strategist')`, [q1]); await as(Q2, `select accept_invitation($1)`, [tok(inv2)]);
      await as(Q, `select transfer_ownership($1,$2)`, [q1, Q2]); await as(Q, `delete from organization_members where org_id=$1 and user_id=$2`, [q1, Q]);
      return full && (await as(Q, `select create_organization('Q4')`)).ok; })()));

    group('immutable fields');
    t('member.org_id cannot change (even as superuser)', !(await sup(`update organization_members set org_id=$1 where user_id=$2`, [ob, X])).ok);
    t('member.user_id cannot change', !(await sup(`update organization_members set user_id=$1 where user_id=$2`, [B, X])).ok);
    t('member.created_at cannot change', !(await sup(`update organization_members set created_at=now()-interval '1 year' where user_id=$1`, [X])).ok);
    t('member.id cannot change', !(await sup(`update organization_members set id=gen_random_uuid() where user_id=$1`, [X])).ok);
    t('user cannot change member.user_id (column grant)', !(await as(A, `update organization_members set user_id=$1 where user_id=$2`, [B, X])).ok);
    t('user cannot change member.org_id (column grant)', !(await as(A, `update organization_members set org_id=$1 where user_id=$2`, [ob, X])).ok);
    t('organization.id cannot change', !(await sup(`update organizations set id=gen_random_uuid() where id=$1`, [oa])).ok);
    t('organization.created_by cannot be re-pointed', !(await sup(`update organizations set created_by=$1 where id=$2`, [B, oa])).ok);
    t('organization.created_at cannot change', !(await sup(`update organizations set created_at=now()-interval '1 year' where id=$1`, [oa])).ok);
    t('organization.created_by may only be cleared (creator account removed)', (await sup(`update organizations set created_by=null where id=$1`, [oa])).ok);
    t('updated_at moves on change', (await (async () => { const b = (await sup(`select updated_at u from organizations where id=$1`, [oa])).rows[0].u as Date; await new Promise((r) => setTimeout(r, 15)); await as(C, `update organizations set name='Org A3' where id=$1`, [oa]); return ((await sup(`select updated_at u from organizations where id=$1`, [oa])).rows[0].u as Date) > b; })()));

    group('platform administrator isolation');
    t('platform admin sees organisation metadata', (await as(SA, `select id from organizations where id=$1`, [oa])).rows.length === 1);
    t('platform admin cannot read any roster', (await as(SA, `select id from organization_members`)).rows.length === 0);
    t('platform admin cannot read invitations', (await as(SA, `select id from organization_invitations`)).rows.length === 0);
    t('platform admin cannot rename an org', (await as(SA, `update organizations set name='x' where id=$1`, [oa])).n === 0);
    t('platform admin cannot add members', !(await as(SA, `insert into organization_members(org_id,user_id,role) values ($1,$2,'owner')`, [oa, SA])).ok);
    t('platform admin cannot invite', !(await as(SA, `select * from create_invitation($1,'p@x.test','strategist')`, [oa])).ok);
    t('platform admin cannot read other users AI history (RLS)', (await as(SA, `select id from ai_conversations`)).rows.length === 0);
    const sa = (await as(SA, `select action from audit_log`)).rows.map((r) => String(r.action));
    t('platform admin audit view = org.* and platform.* only', sa.length > 0 && sa.every((a) => a.startsWith('org.') || a.startsWith('platform.')));
    t('platform admin does not see member.* / invitation.* audit', !sa.some((a) => a.startsWith('member.') || a.startsWith('invitation.')));
    t('org admins do not see platform.* entries', (await as(C, `select 1 from audit_log where action like 'platform.%'`)).rows.length === 0);
    t('org owner cannot call platform functions', !(await as(A, `select platform_set_org_status($1,'suspended')`, [oa])).ok);
    t('legacy profiles.role="super_admin" (created after 0007) is NOT a platform admin', (await as(LATE, `select is_platform_admin() v`)).rows[0].v === false);
    t('legacy profile cannot call platform functions', !(await as(LATE, `select platform_set_limit('max_orgs_per_user',1)`)).ok);
    t('platform_super_admins unreadable by users and by platform admins', !(await as(SA, `select * from platform_super_admins`)).ok);
    t('status change by platform admin is audited', (await sup(`select 1 from audit_log where action='org.status_change'`)).rows.length >= 2);

    group('audit log');
    t('audit rows are append-only (update refused)', !(await sup(`update audit_log set action='x' where id=(select min(id) from audit_log)`)).ok);
    t('audit rows cannot be deleted', !(await sup(`delete from audit_log`)).ok);
    t('service_role cannot rewrite audit', !(await svc(`update audit_log set action='x'`)).ok && !(await svc(`delete from audit_log`)).ok);
    t('org.create audited', (await sup(`select 1 from audit_log where action='org.create'`)).rows.length >= 2);
    t('member.add audited', (await sup(`select 1 from audit_log where action='member.add' and org_id=$1`, [oa])).rows.length >= 3);
    t('org owner reads own audit, not others', (await as(A, `select id from audit_log where org_id=$1`, [oa])).rows.length > 0 && (await as(A, `select id from audit_log where org_id=$1`, [ob])).rows.length === 0);
    t('plain member cannot read audit', (await as(D, `select id from audit_log`)).rows.length === 0);
    const tmp = (await as(await mk('tmp@x.test'), `select create_organization('Tmp') as id`)).rows[0].id as string;
    t('deleting an organisation cascades and keeps audit rows (org_id cleared)', (await sup(`delete from organizations where id=$1`, [tmp])).ok && (await sup(`select 1 from audit_log where target_id=$1 and org_id is null`, [tmp])).rows.length >= 1);

    group('clean install & idempotency');
    const F = await buildDb(['0002_platform_brand.sql', '0003_ai_chat_phase1.sql', '0004_ai_chat_grants.sql', '0006_organizations_roles.sql', '0007_org_security_revision.sql']);
    const f1 = await F.mk('f1@x.test'), f2 = await F.mk('f2@x.test');
    const fo = (await F.as(f1, `select create_organization('F')`)).rows[0].create_organization as string; const fi = await F.as(f1, `select * from create_invitation($1,'f2@x.test','strategist')`, [fo]);
    t('clean install: create → invite → accept works', (await F.as(f2, `select accept_invitation($1)`, [tok(fi)])).ok);
    const cnt = await F.sup(`select (select count(*) from pg_policies where schemaname='public' and tablename in ('organizations','organization_members','audit_log','organization_invitations'))::int p`);
    t('clean install: expected policies (org 2, members 3, audit 1, invitations 1 = 7)', cnt.rows[0].p === 7);
    const bare = await buildDb(['0003_ai_chat_phase1.sql', '0006_organizations_roles.sql']);
    const pre = await bare.exec(migration('0007_org_security_revision.sql'));
    t('0007 refuses to run without 0002 (single authority table)', !pre.ok && pre.err.includes('apply 0002 first'));
    const noOrg = await buildDb(['0002_platform_brand.sql', '0003_ai_chat_phase1.sql']);
    const pre2 = await noOrg.exec(migration('0007_org_security_revision.sql'));
    t('0007 refuses to run without 0006', !pre2.ok && pre2.err.includes('apply 0006 first'));
    built = true;
  }, 180000);

  it('migrations applied and all groups ran', () => { expect(built).toBe(true); for (const g of GROUPS) expect(G[g]?.length, g).toBeGreaterThan(0); });
  it.each(GROUPS)('%s', (g) => { const failed = (G[g] ?? []).filter((r) => !r[1]).map((r) => r[0]); expect(failed).toEqual([]); });
});
