import { Bebas_Neue, Dancing_Script, Montserrat, Playfair_Display, Poppins } from 'next/font/google';
import type { DpFont } from '@/lib/dp';

// Fonts a creator can pick for the name on their banner. Loaded only on /dp pages.
const montserrat = Montserrat({ subsets: ['latin'], weight: ['400', '700'], display: 'swap' });
const poppins = Poppins({ subsets: ['latin'], weight: ['400', '700'], display: 'swap' });
const playfair = Playfair_Display({ subsets: ['latin'], weight: ['400', '700'], display: 'swap' });
const dancing = Dancing_Script({ subsets: ['latin'], weight: ['400', '700'], display: 'swap' });
const bebas = Bebas_Neue({ subsets: ['latin'], weight: ['400'], display: 'swap' });

/** CSS font-family strings, usable directly in canvas `ctx.font`. */
export const DP_FONT_FAMILIES: Record<DpFont, string> = {
  montserrat: montserrat.style.fontFamily,
  poppins: poppins.style.fontFamily,
  playfair: playfair.style.fontFamily,
  dancing: dancing.style.fontFamily,
  bebas: bebas.style.fontFamily,
};

export const DP_FONT_OPTIONS: { id: DpFont; label: string }[] = [
  { id: 'montserrat', label: 'Montserrat (clean)' },
  { id: 'poppins', label: 'Poppins (friendly)' },
  { id: 'playfair', label: 'Playfair (elegant)' },
  { id: 'dancing', label: 'Dancing Script (handwritten)' },
  { id: 'bebas', label: 'Bebas Neue (bold caps)' },
];
