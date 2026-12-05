import { describe, it, expect } from 'vitest';
import { PLATFORM_BRAND, canUpdatePlatformBrand, stripPlatformBrandKeys } from '../src/lib/brand';
import { DEFAULT_MATRIX } from '../src/services/permissions';

describe('platform brand protection', () => {
  it('only the platform owner can update the logo; no in-app role can', () => {
    for (const r of Object.keys(DEFAULT_MATRIX)) expect(canUpdatePlatformBrand(r)).toBe(false);
    expect(canUpdatePlatformBrand(undefined)).toBe(false);
    expect(canUpdatePlatformBrand('superAdmin')).toBe(true);
  });
  it('workspace payloads cannot carry platform-brand overrides', () => {
    const out = stripPlatformBrandKeys({ legalName: 'X', logo: 'data:image/png;base64,AA', platform_logo: 'x', hideLogo: true, brandColor: 'red', poweredBy: false, hide_platform_brand: true });
    expect(out).toEqual({ legalName: 'X', logo: 'data:image/png;base64,AA' });
  });
  it('brand constant is frozen and keeps the original aspect ratio', () => {
    expect(Object.isFrozen(PLATFORM_BRAND)).toBe(true);
    expect(PLATFORM_BRAND.name).toBe('SMART TOOLS');
    expect(PLATFORM_BRAND.logoSize.width / PLATFORM_BRAND.logoSize.height).toBeCloseTo(185 / 76, 3);
  });
});
