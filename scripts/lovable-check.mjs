#!/usr/bin/env node
// Objective pass/fail check of an experiment copy (e.g. what Lovable produced) against THIS canonical repo. Read-only.
//   node scripts/lovable-check.mjs <path-to-experiment-copy>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cand = path.resolve(process.argv[2] ?? '');
if (!process.argv[2] || !fs.existsSync(cand)) { console.error('usage: node scripts/lovable-check.mjs <experiment-dir>'); process.exit(2); }
const rd = (r, f) => { try { return fs.readFileSync(path.join(r, f), 'utf8'); } catch { return null; } };
const rj = (r, f) => { try { return JSON.parse(rd(r, f)); } catch { return null; } };
const ls = (r, d) => { try { return fs.readdirSync(path.join(r, d)); } catch { return []; } };
const walk = (r, d, ext) => { let n = 0; const go = (p) => { for (const e of fs.readdirSync(p, { withFileTypes: true })) { if (e.name === 'node_modules') continue; const q = path.join(p, e.name); e.isDirectory() ? go(q) : q.endsWith(ext) && n++; } }; try { go(path.join(r, d)); } catch { /* missing dir */ } return n; };
const routes = (r) => new Set([...(rd(r, 'src/App.tsx') ?? '').matchAll(/path="([^"]+)"/g)].map((m) => m[1]));
const results = []; const check = (name, ok, detail = '') => results.push({ name, ok, detail });

const bp = rj(base, 'package.json'), cp = rj(cand, 'package.json');
check('package.json present', !!cp);
if (cp) {
  const deps = { ...cp.dependencies, ...cp.devDependencies };
  const major = (v) => String(v ?? '').replace(/^[^\d]*/, '').split('.')[0];
  check('React 18', major(deps.react) === '18', deps.react);
  check('React Router v6', major(deps['react-router-dom']) === '6', deps['react-router-dom']);
  check('Tailwind 3', major(deps.tailwindcss) === '3', deps.tailwindcss);
  check('Vite present, no SSR framework', !!deps.vite && !deps['@tanstack/react-start'] && !deps.next && !deps['@tanstack/start'], '');
  for (const d of ['zustand', '@supabase/supabase-js', 'zod', 'react-hook-form', 'recharts', 'docx', 'exceljs']) check(`dependency kept: ${d}`, !!deps[d]);
  const added = Object.keys(deps).filter((d) => !(bp.dependencies?.[d] || bp.devDependencies?.[d]));
  const removed = Object.keys({ ...bp.dependencies, ...bp.devDependencies }).filter((d) => !deps[d]);
  check('no removed dependencies', removed.length === 0, removed.join(', '));
  check('no unexpected new dependencies (review list)', added.length === 0, added.join(', '));
  check('no Lovable-Cloud/Drizzle/Bun artefacts', !deps['drizzle-orm'] && !fs.existsSync(path.join(cand, 'bun.lockb')) && !fs.existsSync(path.join(cand, 'drizzle.config.ts')), '');
}
check('supabase/migrations kept (same file names)', JSON.stringify(ls(base, 'supabase/migrations').sort()) === JSON.stringify(ls(cand, 'supabase/migrations').sort()), `${ls(cand, 'supabase/migrations').length} vs ${ls(base, 'supabase/migrations').length}`);
check('supabase/functions kept', ls(cand, 'supabase/functions').length >= ls(base, 'supabase/functions').length);
check('tests not reduced', walk(cand, 'tests', '.test.ts') >= walk(base, 'tests', '.test.ts'), `${walk(cand, 'tests', '.test.ts')} vs ${walk(base, 'tests', '.test.ts')} files`);
check('feature folders kept', ls(base, 'src/features').every((f) => ls(cand, 'src/features').includes(f)), ls(base, 'src/features').filter((f) => !ls(cand, 'src/features').includes(f)).join(', '));
const rb = routes(base), rc = routes(cand);
check('route set identical', [...rb].every((r) => rc.has(r)) && rb.size === rc.size, `missing: ${[...rb].filter((r) => !rc.has(r)).join(' ')} | extra: ${[...rc].filter((r) => !rb.has(r)).join(' ')}`);
check('index.html is RTL Arabic', /lang="ar"/.test(rd(cand, 'index.html') ?? '') && /dir="rtl"/.test(rd(cand, 'index.html') ?? ''));
check('design tokens file unchanged (tailwind.config.js)', rd(base, 'tailwind.config.js') === rd(cand, 'tailwind.config.js'));
check('no secrets-looking strings', !/sk-[A-Za-z0-9_-]{20,}|sbp_[A-Za-z0-9]{20,}|sb_secret_|service_role["' ]*[:=]["' ]*eyJ/.test([rd(cand, '.env'), rd(cand, '.env.local')].join('')));
let bad = 0; for (const r of results) { if (!r.ok) bad++; console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.detail ? '  — ' + r.detail : ''}`); }
console.log(bad ? `\nFAIL: ${bad} check(s) failed. Run also: npm ci && npx tsc --noEmit && npm test && npm run build inside the copy.` : '\nSTRUCTURE OK. Now run: npm ci && npx tsc --noEmit && npm test && npm run build inside the copy.');
process.exit(bad ? 1 : 0);
