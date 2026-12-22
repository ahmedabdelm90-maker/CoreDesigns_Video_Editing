import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { findBinDir, startCluster } from './realPg';

/** The read-only SQL scripts we hand to the owner (staging validation + migration-state report) must themselves be correct: run them on a real local PostgreSQL. */
const read = (f: string) => fs.readFileSync(path.join(__dirname, '../supabase/staging', f), 'utf8');
describe.skipIf(!findBinDir())('staging SQL scripts on real PostgreSQL', () => {
  let pg: Awaited<ReturnType<typeof startCluster>>;
  beforeAll(async () => { pg = await startCluster(['0002_platform_brand.sql', '0003_ai_chat_phase1.sql', '0004_ai_chat_grants.sql', '0006_organizations_roles.sql', '0007_org_security_revision.sql']); }, 120000);
  afterAll(async () => { await pg?.stop(); });

  it('validate.sql: every check says OK on a clean install of 0002..0007', async () => {
    const r = await pg.psql(read('validate.sql'));
    expect(r.code, r.err).toBe(0);
    const rows = r.out.trim().split('\n').map((l) => l.split('|'));
    expect(rows.length).toBeGreaterThanOrEqual(14);
    expect(rows.filter((x) => x[1] !== 'OK').map((x) => x[0])).toEqual([]);
  });

  it('validate.sql detects a weakened database (extra grant => FAIL)', async () => {
    await pg.psql(`grant insert on organization_members to authenticated;`);
    const r = await pg.psql(read('validate.sql'));
    expect(r.out).toMatch(/authenticated cannot INSERT[^\n]*\|FAIL/);
    await pg.psql(`revoke insert on organization_members from authenticated;`);
  });

  it('migration-state.sql reports the real history (0001 not applied; 0002,0003,0004,0006,0007 applied; 0005 absent here)', async () => {
    await pg.psql(`create schema if not exists storage; create table if not exists storage.buckets (id text);`);
    const r = await pg.psql(read('migration-state.sql'));
    expect(r.code, r.err).toBe(0);
    const by = Object.fromEntries(r.out.trim().split('\n').map((l) => { const p = l.split('|'); return [p[0].slice(0, 4), p[3]]; }));
    expect(by).toMatchObject({ '0001': 'NOT APPLIED', '0002': 'APPLIED', '0003': 'APPLIED', '0004': 'APPLIED', '0006': 'APPLIED', '0007': 'APPLIED', '0005': 'NOT APPLIED' });
  });
});
