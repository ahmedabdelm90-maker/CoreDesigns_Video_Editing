import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { findBinDir, startCluster } from './realPg';

/** REAL-PostgreSQL concurrency tests (parallel independent sessions). Local server, not Supabase staging. */
const FILES = ['0002_platform_brand.sql', '0003_ai_chat_phase1.sql', '0004_ai_chat_grants.sql', '0006_organizations_roles.sql', '0007_org_security_revision.sql'];
describe.skipIf(!findBinDir())('0007 concurrency on real PostgreSQL', () => {
  let pg: Awaited<ReturnType<typeof startCluster>>;
  beforeAll(async () => { pg = await startCluster(FILES); }, 120000);
  afterAll(async () => { await pg?.stop(); });
  const user = async (email: string) => (await pg.psql(`insert into auth.users(email) values ('${email}') returning id;`)).out.trim().split('\n')[0];
  const n = async (sql: string) => Number((await pg.psql(sql)).out.trim().split('\n')[0]);

  it('12 parallel create_organization by one user: exactly 3 succeed (limit 3), never more', async () => {
    const u = await user('par@x.test');
    const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => pg.asUser(u, `select create_organization('P${i}');`)));
    expect(rs.filter((r) => r.code === 0).length).toBe(3);
    expect(rs.filter((r) => r.code !== 0).every((r) => r.err.includes('org_limit_reached'))).toBe(true);
    expect(await n(`select count(*) from organization_members where user_id='${u}' and role='owner';`)).toBe(3);
  }, 120000);

  it('parallel org creation by DIFFERENT users does not interfere (each gets its own 3)', async () => {
    const us = await Promise.all(['d1', 'd2', 'd3'].map((e) => user(`${e}@x.test`)));
    const rs = await Promise.all(us.flatMap((u) => Array.from({ length: 4 }, (_, i) => pg.asUser(u, `select create_organization('D${i}');`))));
    expect(rs.filter((r) => r.code === 0).length).toBe(9);
  }, 120000);

  it('same invitation token used by 8 parallel sessions: exactly one acceptance, one membership', async () => {
    const owner = await user('own@x.test'); const guest = await user('guest@x.test');
    const org = (await pg.asUser(owner, `select create_organization('Inv');`)).out.trim().split('\n').pop()!;
    const token = (await pg.asUser(owner, `select token from create_invitation('${org}','guest@x.test','strategist');`)).out.trim().split('\n').pop()!;
    const rs = await Promise.all(Array.from({ length: 8 }, () => pg.asUser(guest, `select accept_invitation('${token}');`)));
    expect(rs.filter((r) => r.code === 0).length).toBe(1);
    expect(await n(`select count(*) from organization_members where org_id='${org}' and user_id='${guest}';`)).toBe(1);
    expect(await n(`select count(*) from organization_invitations where org_id='${org}' and status='accepted';`)).toBe(1);
  }, 120000);

  it('two concurrent ownership transfers by the same owner: only one wins, never two new owners', async () => {
    const o = await user('to@x.test'), b = await user('tb@x.test'), c = await user('tc@x.test');
    const org = (await pg.asUser(o, `select create_organization('Tr');`)).out.trim().split('\n').pop()!;
    for (const [e, id] of [['tb@x.test', b], ['tc@x.test', c]] as const) { const t = (await pg.asUser(o, `select token from create_invitation('${org}','${e}','strategist');`)).out.trim().split('\n').pop()!; await pg.asUser(id, `select accept_invitation('${t}');`); }
    const rs = await Promise.all([pg.asUser(o, `select transfer_ownership('${org}','${b}');`), pg.asUser(o, `select transfer_ownership('${org}','${c}');`)]);
    expect(rs.filter((r) => r.code === 0).length).toBe(1);
    expect(await n(`select count(*) from organization_members where org_id='${org}' and role='owner' and status='active';`)).toBe(1);
  }, 120000);

  it('two owners leaving at the same moment: the organisation is never left without an owner', async () => {
    const o1 = await user('l1@x.test'), o2 = await user('l2@x.test');
    const org = (await pg.asUser(o1, `select create_organization('Leave');`)).out.trim().split('\n').pop()!;
    const t = (await pg.asUser(o1, `select token from create_invitation('${org}','l2@x.test','strategist');`)).out.trim().split('\n').pop()!; await pg.asUser(o2, `select accept_invitation('${t}');`);
    await pg.asUser(o1, `select transfer_ownership('${org}','${o2}',true);`);
    expect(await n(`select count(*) from organization_members where org_id='${org}' and role='owner';`)).toBe(2);
    // Force a real overlap: session 1 holds its (uncommitted) delete open for 1.2 s while session 2 deletes the other owner.
    const rs = await Promise.all([
      pg.asUser(o1, `begin; delete from organization_members where org_id='${org}' and user_id='${o1}'; select pg_sleep(1.2); commit;`),
      pg.asUser(o2, `select pg_sleep(0.4); begin; delete from organization_members where org_id='${org}' and user_id='${o2}'; commit;`)]);
    expect(rs.filter((r) => r.code === 0).length).toBe(1);
    expect(await n(`select count(*) from organization_members where org_id='${org}' and role='owner' and status='active';`)).toBe(1);
  }, 120000);
});
