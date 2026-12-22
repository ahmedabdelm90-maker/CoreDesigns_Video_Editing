import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { STUBS, migration } from '../tests/helpers/pgHarness';

/** REAL PostgreSQL (server binaries on this machine) for the things pglite cannot do: several concurrent sessions. Skipped automatically when no server is installed. */
export const findBinDir = (): string | null => {
  const root = '/usr/lib/postgresql';
  if (!fs.existsSync(root)) return null;
  const v = fs.readdirSync(root).filter((d) => fs.existsSync(path.join(root, d, 'bin', 'initdb'))).sort((a, b) => Number(b) - Number(a))[0];
  return v ? path.join(root, v, 'bin') : null;
};

export interface Out { code: number; out: string; err: string }
const asRoot = typeof process.getuid === 'function' && process.getuid() === 0;
const exec = (cmd: string, args: string[], input?: string): Promise<Out> => new Promise((resolve) => {
  const [c, a] = asRoot ? ['runuser', ['-u', 'postgres', '--', cmd, ...args]] as const : [cmd, args] as const;
  const p = spawn(c, a as string[], { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '', err = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
  p.on('close', (code) => resolve({ code: code ?? 1, out, err })); if (input !== undefined) p.stdin.end(input); else p.stdin.end();
});

export async function startCluster(files: string[]) {
  const bin = findBinDir(); if (!bin) throw new Error('no postgres server binaries');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nasaq-pg-')); fs.chmodSync(dir, 0o777);
  const data = path.join(dir, 'data'), port = String(54000 + Math.floor(Math.random() * 900));
  const i = await exec(path.join(bin, 'initdb'), ['-D', data, '-A', 'trust', '-U', 'postgres', '--no-sync']); if (i.code) throw new Error('initdb: ' + i.err);
  const s = await exec(path.join(bin, 'pg_ctl'), ['-D', data, '-l', path.join(dir, 'server.log'), '-o', `-p ${port} -k ${dir} -c listen_addresses='' -c fsync=off -c max_connections=100`, '-w', 'start']); if (s.code) throw new Error('pg_ctl: ' + s.err);
  const psql = (sql: string) => exec(path.join(bin, 'psql'), ['-h', dir, '-p', port, '-U', 'postgres', '-d', 'postgres', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1'], sql);
  let r = await psql(STUBS); if (r.code) throw new Error('stubs: ' + r.err);
  for (const f of files) { r = await psql(migration(f)); if (r.code) throw new Error(f + ': ' + r.err); }
  /** One independent session (own connection) acting as `uid` through the same role Supabase uses for logged-in users. */
  const asUser = (uid: string, sql: string) => psql(`set role authenticated;\nselect set_config('request.jwt.claim.sub','${uid}',false) \\g /dev/null\n${sql}`);
  const stop = async () => { await exec(path.join(bin, 'pg_ctl'), ['-D', data, '-m', 'immediate', 'stop']); spawnSync('rm', ['-rf', dir]); };
  return { psql, asUser, stop };
}
