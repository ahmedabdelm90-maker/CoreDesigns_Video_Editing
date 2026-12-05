import { PLATFORM_BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';

/**
 * The ONLY way the SMART TOOLS logo is rendered. Intentionally has no `src`, colour or custom-size props:
 * the artwork is the official one, keeps its aspect ratio and transparency, and always sits on the dark brand
 * surface so the cream wordmark stays legible in light and dark mode.
 */
const H = { sm: 26, md: 34, lg: 48, xl: 72 } as const;
export type BrandLogoSize = keyof typeof H;

export function BrandLogo({ variant = 'full', size = 'md', className }: { variant?: 'full' | 'mark'; size?: BrandLogoSize; className?: string }) {
  const h = H[size];
  const mark = variant === 'mark';
  const { width: iw, height: ih } = mark ? PLATFORM_BRAND.markSize : PLATFORM_BRAND.logoSize;
  const w = Math.round((h * iw) / ih);
  return (
    <span data-testid="brand-logo" data-variant={variant} className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-btn bg-gradient-dark', mark ? 'px-1.5 py-1' : 'px-2.5 py-1.5', className)}>
      <img src={mark ? PLATFORM_BRAND.mark : PLATFORM_BRAND.logo} alt={PLATFORM_BRAND.name} width={w} height={h} draggable={false} onContextMenu={(e) => e.preventDefault()} style={{ width: w, height: h, objectFit: 'contain' }} />
    </span>
  );
}

/** Fixed attribution used inside shared client spaces. Not configurable. */
export function PoweredBy({ className }: { className?: string }) {
  return (
    <span data-testid="powered-by" className={cn('inline-flex items-center gap-2 text-[11px] text-muted', className)}>
      <span dir="ltr">Powered by</span><BrandLogo size="sm" />
    </span>
  );
}

export function FullScreenLoader() {
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-bg" role="status" aria-busy="true" data-testid="boot-loader">
      <div className="flex flex-col items-center gap-5"><BrandLogo size="xl" className="animate-pulse" /><div className="h-1 w-40 overflow-hidden rounded-full bg-line"><div className="h-full w-1/3 animate-[shimmer_1.2s_infinite] rounded-full bg-primary" /></div></div>
    </div>
  );
}
