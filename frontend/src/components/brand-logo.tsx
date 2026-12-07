'use client';

import { cn } from '@/lib/utils';
import { isChristmasSeason } from '@/lib/season';
import { SantaHat } from '@/components/christmas/santa-hat';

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

export function BrandLogo({
  src,
  alt,
  className,
}: {
  src?: string;
  alt?: string;
  /** Background the logo sits on (no longer changes rendering) */
  on?: 'light' | 'dark';
  className?: string;
}) {
  if (!src) return null;
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={APP_ICON_TILE}
      alt={alt ?? ''}
      width={192}
      height={192}
      className={cn('aspect-square object-contain', className)}
    />
  );
  if (!isChristmasSeason()) return img;

  // Festive season: a Santa hat on the logo. Margin/shrink classes move to the
  // wrapper so the logo keeps its place in the layout.
  const classes = (className || '').split(/\s+/).filter(Boolean);
  const isOuter = (c: string) => /^-?m[xytrbl]?-/.test(c) || c === 'shrink-0';
  const outer = classes.filter(isOuter);
  const inner = classes.filter((c) => !isOuter(c));
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 align-middle',
        outer.includes('mx-auto') && 'flex w-fit',
        outer,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={APP_ICON_TILE}
        alt={alt ?? ''}
        width={192}
        height={192}
        className={cn('aspect-square object-contain', inner)}
      />
      <SantaHat className="absolute -right-[22%] -top-[40%] w-[78%] rotate-[24deg]" />
    </span>
  );
}
