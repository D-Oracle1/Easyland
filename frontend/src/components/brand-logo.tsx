'use client';

import { cn } from '@/lib/utils';
import { isChristmasSeason } from '@/lib/season';

/**
 * The company logo exactly as it appears on the installed app icon: the logo
 * on the green brand tile, generated per tenant by /api/app-icon. Using the
 * same image everywhere (sidebar, navbar, footer, login, reports, favicon,
 * splash) keeps the brand consistent and always readable on any background.
 *
 * `src` only says whether the tenant has a logo (callers pass branding.logo);
 * the tile itself is fetched same-origin and sized for crisp display.
 * `on` is kept for call-site compatibility — the tile works on both.
 */
export const APP_ICON_TILE = '/api/app-icon?size=192&rounded=1&v=2';

/** Festive wreath logo, shown instead of the tile from 1 Dec to 6 Jan. */
const FESTIVE_LOGO = '/brand/festive-logo-128.webp';
const FESTIVE_LOGO_2X = '/brand/festive-logo-256.webp';

export function BrandLogo({
  src,
  alt,
  className,
  seasonal = true,
}: {
  src?: string;
  alt?: string;
  /** Background the logo sits on (no longer changes rendering) */
  on?: 'light' | 'dark';
  className?: string;
  /** false = always the plain tile (printed reports) */
  seasonal?: boolean;
}) {
  if (!src) return null;
  if (seasonal && isChristmasSeason()) {
    return (
      // The wreath is round with a transparent background: drop tile styling
      // (rounded corners, shadows, rings) and let it overhang slightly so the
      // "e" stays as readable as on the plain tile.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={FESTIVE_LOGO}
        srcSet={`${FESTIVE_LOGO} 1x, ${FESTIVE_LOGO_2X} 2x`}
        alt={alt ?? ''}
        width={128}
        height={128}
        className={cn('aspect-square object-contain', className, '!rounded-none !shadow-none !ring-0 scale-[1.3] drop-shadow-sm')}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={APP_ICON_TILE}
      alt={alt ?? ''}
      width={192}
      height={192}
      className={cn('aspect-square object-contain', className)}
    />
  );
}
