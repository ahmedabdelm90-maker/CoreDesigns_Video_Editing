import { z } from 'zod';
import type { EntityConfig, FieldDef } from '@/lib/entities';

const numeric = (f: FieldDef, req: string, bad: string) => {
  let n = z.number({ invalid_type_error: bad, required_error: req });
  if (f.min != null) n = n.min(f.min, bad);
  if (f.max != null) n = n.max(f.max, bad);
  return z.preprocess((v) => (v === '' || v == null || (typeof v === 'number' && Number.isNaN(v)) ? null : Number(v)), f.required ? n : n.nullable());
};

/** Builds a Zod schema from the declarative entity config (single source of truth for validation). */
export function buildSchema(cfg: EntityConfig, msgs: { required: string; number: string }) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of cfg.fields) {
    switch (f.type) {
      case 'number': case 'money': case 'percent': case 'rating': shape[f.key] = numeric(f, msgs.required, msgs.number); break;
      case 'multi': case 'refMulti': case 'list': shape[f.key] = z.array(z.string()).optional().default([]); break;
      default: shape[f.key] = f.required ? z.string({ required_error: msgs.required }).trim().min(1, msgs.required) : z.string().optional().default('');
    }
  }
  return z.object(shape).passthrough();
}
