import { cn } from '@/lib/utils';

/** A small Santa hat, drawn to sit tilted on the top-right corner of a logo. */
export function SantaHat({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 56"
      aria-hidden="true"
      focusable="false"
      className={cn('pointer-events-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]', className)}
    >
      {/* red body with a drooping tip */}
      <path
        d="M9 42 C 13 22, 29 7, 46 8 C 55 9, 60 16, 57 27 C 54 21, 49 19, 45 21 C 49 28, 52 35, 55 42 Z"
        fill="#d62828"
      />
      {/* shading on the fold */}
      <path d="M45 21 C 49 28, 52 35, 55 42 L 47 42 C 46 34, 45 27, 45 21 Z" fill="#a4161a" opacity="0.55" />
      {/* white fur band */}
      <rect x="4" y="38" width="56" height="13" rx="6.5" fill="#ffffff" />
      <rect x="4" y="38" width="56" height="13" rx="6.5" fill="none" stroke="#e5e7eb" strokeWidth="1" />
      {/* pompom */}
      <circle cx="56" cy="28" r="6.5" fill="#ffffff" stroke="#e5e7eb" strokeWidth="1" />
    </svg>
  );
}
