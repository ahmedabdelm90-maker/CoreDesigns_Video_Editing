import logoUrl from '@/assets/brand/smart-tools-logo.png';
import owlUrl from '@/assets/brand/smart-tools-owl.png';

/**
 * SMART TOOLS — official platform identity. FIXED: part of the product, not a user/workspace setting.
 * - Not stored in the db, localStorage, settings or any per-client/per-workspace record.
 * - Only the platform owner (Super Admin) may replace the asset, and only by shipping a new build /
 *   via the server-side `platform_brand` table (supabase/migrations/0002_platform_brand.sql, RLS-protected, not deployed).
 * - Workspace logos (provider / client) are separate and never replace this one.
 */
export const PLATFORM_BRAND = Object.freeze({
  name: 'SMART TOOLS',
  logo: logoUrl,
  mark: owlUrl,
  /** intrinsic size of the original artwork (aspect ratio must never change) */
  logoSize: Object.freeze({ width: 185, height: 76 }),
  markSize: Object.freeze({ width: 47, height: 62 }),
  poweredBy: 'Powered by SMART TOOLS',
});

/** Only the platform owner may update the official logo. No in-app role (admin included) can. */
export const PLATFORM_OWNER_ROLE = 'superAdmin';
export const canUpdatePlatformBrand = (role: string | null | undefined): boolean => role === PLATFORM_OWNER_ROLE;

/** Keys that describe the platform identity; any workspace/user payload containing them is stripped. */
const PROTECTED = /^(platform[_-]?(logo|brand)|smart[_-]?tools[_-]?(logo|brand)|brand[_-]?(logo|mark|hidden|size|color|colour)|hide[_-]?(platform[_-]?)?(logo|brand)|powered[_-]?by)/i;
export function stripPlatformBrandKeys<T extends Record<string, unknown>>(o: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o ?? {})) if (!PROTECTED.test(k)) out[k] = v;
  return out as T;
}
