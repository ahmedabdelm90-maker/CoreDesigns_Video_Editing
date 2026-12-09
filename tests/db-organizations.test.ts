import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';

/** Runs migration 0006 on an in-process Postgres (pglite) with stubbed Supabase roles/auth and checks tenant isolation + role rules. */
const results: [string, boolean, string][] = [];
describe('0006 organizations / roles (RLS)', () => {
  let ok = false;
  beforeAll(async () => {
    const db = new PGlite();
    await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon, service_role; grant usage on schema public to authenticated, anon, service_role;
create table profiles (id uuid primary key references auth.users(id), email text, role text not null default 'member' check (role in ('member','admin','super_admin')));
grant select on profiles to authenticated;`);
    await db.exec(fs.readFileSync(path.join(__dirname, '../supabase/migrations/0006_organizations_roles.sql'), 'utf8'));
    const mk = async (e: string, role = 'member') => { const r = await db.query<{ id: string }>(`insert into auth.users(email) values ($1) returning id`, [e]); await db.query(`insert into profiles(id,email,role) values ($1,$2,$3)`, [r.rows[0].id, e, role]); return r.rows[0].id; };
    const A = await mk('a@x'), B = await mk('b@x'), C = await mk('c@x'), M = await mk('m@x'), SA = await mk('sa@x', 'super_admin'), D = await mk('d@x'), CL = await mk('cl@x');
    const as = async (u: string, sql: string, params: unknown[] = []) => { await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${u}',false)`); try { const r = await db.query<any>(sql, params); return { ok: true, rows: r.rows, n: r.affectedRows ?? 0 }; } catch (e) { return { ok: false, rows: [] as any[], n: 0, err: (e as Error).message }; } finally { await db.exec('reset role'); } };
    const t = (name: string, cond: boolean) => results.push([name, cond, '']);
    // org creation
    const oa = (await as(A, `select create_organization('Org A') as id`)).rows[0].id; await as(B, `select create_organization('Org B') as id`);
    t('create_organization returns id and owner membership', (await as(A, `select role from organization_members where org_id=$1 and user_id=$2`, [oa, A])).rows[0]?.role === 'owner');
    t('direct insert into organizations is denied', !(await as(A, `insert into organizations(name) values ('x')`)).ok);
    t('no session (no uid) cannot create an org', !(await as('', `select create_organization('z')`)).ok);
    // cross-tenant isolation
    t('B cannot see Org A', (await as(B, `select id from organizations where id=$1`, [oa])).rows.length === 0);
    t('B cannot see Org A members', (await as(B, `select id from organization_members where org_id=$1`, [oa])).rows.length === 0);
    t('B cannot add self into Org A', !(await as(B, `insert into organization_members(org_id,user_id,role) values ($1,$2,'owner')`, [oa, B])).ok);
    t('B cannot add self as member of Org A', !(await as(B, `insert into organization_members(org_id,user_id,role) values ($1,$2,'strategist')`, [oa, B])).ok);
    t('B cannot rename Org A', ((await as(B, `update organizations set name='hacked' where id=$1`, [oa])).n) === 0);
    // owner / admin / member rules
    t('owner adds admin', (await as(A, `insert into organization_members(org_id,user_id,role) values ($1,$2,'admin')`, [oa, C])).ok);
    t('owner adds media_buyer', (await as(A, `insert into organization_members(org_id,user_id,role) values ($1,$2,'media_buyer')`, [oa, M])).ok);
    t('admin can add a strategist', (await as(C, `insert into organization_members(org_id,user_id,role) values ($1,$2,'strategist')`, [oa, D])).ok);
    t('admin cannot add an owner', !(await as(C, `insert into organization_members(org_id,user_id,role) values ($1,$2,'owner')`, [oa, B])).ok);
    t('admin cannot promote member to admin', ((await as(C, `update organization_members set role='admin' where org_id=$1 and user_id=$2`, [oa, M])).n) === 0);
    t('media_buyer cannot add members', !(await as(M, `insert into organization_members(org_id,user_id,role) values ($1,$2,'client')`, [oa, B])).ok);
    t('member cannot change own role to owner', ((await as(M, `update organization_members set role='owner' where org_id=$1 and user_id=$2`, [oa, M])).n) === 0);
    t('member can read roster', (await as(M, `select user_id from organization_members where org_id=$1`, [oa])).rows.length >= 3);
        await as(A, `insert into organization_members(org_id,user_id,role) values ($1,$2,'client')`, [oa, CL]);
        t('client (business owner) sees only their own row', (await as(CL, `select user_id from organization_members where org_id=$1`, [oa])).rows.length === 1);
    t('member cannot rename org', ((await as(M, `update organizations set name='x' where id=$1`, [oa])).n) === 0);
    t('admin can rename org', ((await as(C, `update organizations set name='Org A2' where id=$1`, [oa])).n) === 1);
    t('admin cannot delete the owner', ((await as(C, `delete from organization_members where org_id=$1 and user_id=$2`, [oa, A])).n) === 0);
    // last owner protection
    t('last owner cannot leave', !(await as(A, `delete from organization_members where org_id=$1 and user_id=$2`, [oa, A])).ok);
    t('last owner cannot be demoted by self', !(await as(A, `update organization_members set role='admin' where org_id=$1 and user_id=$2`, [oa, A])).ok);
    await as(A, `update organization_members set role='owner' where org_id=$1 and user_id=$2`, [oa, C]);
    t('with a second owner, first can leave', (await as(A, `delete from organization_members where org_id=$1 and user_id=$2`, [oa, A])).ok);
    t('after leaving, A no longer sees Org A', (await as(A, `select id from organizations where id=$1`, [oa])).rows.length === 0);
    // suspended org / suspended member
    await db.exec(`update organization_members set status='suspended' where org_id='${oa}' and user_id='${M}'`);
    t('suspended member loses access', (await as(M, `select id from organizations where id=$1`, [oa])).rows.length === 0);
    await db.exec(`update organizations set status='suspended' where id='${oa}'`);
    t('suspended org hides itself from members', (await as(C, `select id from organizations where id=$1`, [oa])).rows.length === 0);
    // platform admin: metadata only, never writes
    t('platform admin sees org metadata', (await as(SA, `select id from organizations where id=$1`, [oa])).rows.length === 1);
    t('platform admin cannot read the roster by default', (await as(SA, `select id from organization_members where org_id=$1`, [oa])).rows.length === 0);
    t('platform admin cannot edit org', ((await as(SA, `update organizations set name='x' where id=$1`, [oa])).n) === 0);
    // audit log
    t('audit entry written for org.create', Number((await db.query<{ c: string }>(`select count(*) c from audit_log where action='org.create'`)).rows[0].c) === 2);
    await db.exec(`update organizations set status='active' where id='${oa}'`);
    t('org owner reads own audit', (await as(C, `select id from audit_log where org_id=$1`, [oa])).rows.length === 1);
    t('other org cannot read audit', (await as(B, `select id from audit_log where org_id=$1`, [oa])).rows.length === 0);
    t('member (non-admin) cannot write audit', !(await as(C, `insert into audit_log(org_id,action) values ($1,'x')`, [oa])).ok);
    t('platform admin reads all audit', (await as(SA, `select id from audit_log`)).rows.length === 2);
    
    await db.exec(`set role anon`); let anonOk = true; try { await db.query(`select * from organizations`); } catch { anonOk = false; } await db.exec('reset role'); t('anon role has no access to organizations', !anonOk);
    ok = true;
  }, 60000);
  it('migration applies and all checks ran', () => { expect(ok).toBe(true); expect(results.length).toBeGreaterThan(30); });
  it('every isolation / role check passes', () => { const failed = results.filter((r) => !r[1]).map((r) => r[0]); expect(failed).toEqual([]); });
});
