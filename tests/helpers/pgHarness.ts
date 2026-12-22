import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';

/** Local database SIMULATION: in-process Postgres (pglite) with stubbed Supabase roles + `auth` schema. It is NOT Supabase itself (no PostgREST/Auth/Storage). */
export const migration = (file: string) => fs.readFileSync(path.join(__dirname, '../../supabase/migrations', file), 'utf8');

export const STUBS = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz default now(), raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon, service_role; grant usage on schema public to authenticated, anon, service_role;`;

export type Row = Record<string, unknown>;
export interface Res { ok: boolean; rows: Row[]; n: number; err: string }

export async function buildDb(files: string[]) {
  const db = new PGlite();
  await db.exec(STUBS);
  for (const f of files) await db.exec(migration(f));
  const run = async (role: 'authenticated' | 'anon' | 'service_role', uid: string, sql: string, params: unknown[] = []): Promise<Res> => {
    await db.exec(`reset role; set role ${role}; select set_config('request.jwt.claim.sub','${uid}',false)`);
    try { const r = await db.query<Row>(sql, params); return { ok: true, rows: r.rows, n: r.affectedRows ?? r.rows.length, err: '' }; }
    catch (e) { return { ok: false, rows: [], n: 0, err: String((e as Error).message) }; }
    finally { await db.exec('reset role'); }
  };
  const as = (uid: string, sql: string, params: unknown[] = []) => run('authenticated', uid, sql, params);
  const anon = (sql: string, params: unknown[] = []) => run('anon', '', sql, params);
  const svc = (sql: string, params: unknown[] = []) => run('service_role', '', sql, params);
  const sup = async (sql: string, params: unknown[] = []): Promise<Res> => { try { const r = await db.query<Row>(sql, params); return { ok: true, rows: r.rows, n: r.affectedRows ?? r.rows.length, err: '' }; } catch (e) { return { ok: false, rows: [], n: 0, err: String((e as Error).message) }; } };
  const exec = async (sql: string): Promise<Res> => { try { await db.exec(sql); return { ok: true, rows: [], n: 0, err: '' }; } catch (e) { return { ok: false, rows: [], n: 0, err: String((e as Error).message) }; } };
  const mk = async (email: string, o: { confirmed?: boolean; profileRole?: string } = {}) => {
    const r = await db.query<{ id: string }>(`insert into auth.users(email, email_confirmed_at) values ($1, $2) returning id`, [email, o.confirmed === false ? null : new Date().toISOString()]);
    if (o.profileRole) await db.query(`update profiles set role=$1 where id=$2`, [o.profileRole, r.rows[0].id]);
    return r.rows[0].id;
  };
  return { db, as, anon, svc, sup, exec, mk };
}
