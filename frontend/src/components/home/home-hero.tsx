'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { Search, MapPin, ArrowUpRight, ChevronRight, LandPlot, Home, Plus } from 'lucide-react';
import { getImageUrl } from '@/lib/api';
import { propertyHref } from '@/lib/property-url';
import { CATEGORY_TYPES, CATEGORY_LABELS, categoryOf, type PropertyCategory } from '@/lib/property-categories';
import { isChristmasSeason } from '@/lib/season';
import { Fireworks } from '@/components/christmas/fireworks';
import { useFestiveSettings } from '@/lib/festive';

type Listings = Record<PropertyCategory, { items: any[]; total: number }>;

const PLACEHOLDER_HERO_IMAGES = [
  'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1600&q=80',
  'https://images.unsplash.com/photo-1605276374104-dee2a0ed3cd6?auto=format&fit=crop&w=1600&q=80',
];

const TABS: { value: '' | PropertyCategory; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'land', label: 'Land' },
  { value: 'homes', label: 'Apartments' },
];

/**
 * Hero surface: the company green (#15803d, hsl 142 72% 29%) taken much darker.
 * NOTCH_BG must match the section background exactly: the corner tabs are cut
 * out of the image with it.
 */
const NOTCH_BG = '#0a2615';
const CARD_BG = 'bg-[#113a22]';
const NOTCH_R = 24; // px radius of the inverted corners around the tabs

const abs = (src: string) => (src.startsWith('http') ? src : getImageUrl(src));

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.08 * i, duration: 0.6, ease: [0.22, 1, 0.36, 1] } }),
};

/** Inverted rounded corner filled with the section colour (curves the image into the tabs). */
function NotchCorner({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute ${className}`}
      style={{
        width: NOTCH_R,
        height: NOTCH_R,
        background: `radial-gradient(circle at 0 100%, transparent ${NOTCH_R - 0.5}px, ${NOTCH_BG} ${NOTCH_R}px)`,
      }}
    />
  );
}

export function HomeHero({
  hero,
  companyName,
  listings,
  loading,
  headlineStat,
}: {
  hero: Record<string, any>;
  companyName: string;
  listings: Listings;
  loading: boolean;
  headlineStat?: { value: string; label: string };
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'' | PropertyCategory>('');

  const heroTitle = hero.title || 'Find Your Perfect Property';
  const heroTitleAccent = hero.titleAccent || `with ${companyName}`;
  const heroSubtitle =
    hero.subtitle || 'Discover premium land and apartments, connect with top realtors, and make your real estate dreams a reality.';

  const raw: string[] = [
    ...(Array.isArray(hero.heroImages) ? hero.heroImages : hero.heroImage ? [hero.heroImage] : []),
    ...(Array.isArray(hero.backgroundImages) ? hero.backgroundImages : hero.backgroundImage ? [hero.backgroundImage] : []),
  ].filter(Boolean);
  const images = Array.from(new Set(raw.length ? raw.map(abs) : PLACEHOLDER_HERO_IMAGES));

  const [slide, setSlide] = useState(0);
  // Client-only so server and client markup always match.
  const [festive, setFestive] = useState(false);
  useEffect(() => { setFestive(isChristmasSeason()); }, []);
  const { settings: festiveSettings } = useFestiveSettings();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const start = useCallback(() => {
    if (images.length <= 1) return;
    timer.current = setInterval(() => setSlide((i) => (i + 1) % images.length), 5500);
  }, [images.length]);
  useEffect(() => {
    start();
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [start]);
  const goTo = (i: number) => {
    setSlide(i);
    if (timer.current) clearInterval(timer.current);
    start();
  };

  const firstImage = (items: any[]) => {
    const p = items.find((x: any) => x?.images?.[0]);
    return p ? abs(p.images[0]) : null;
  };
  // Images for the cards under the hero: real listings first, hero images as fallback
  const landImage = firstImage(listings.land.items) || images[0];
  const homesImage = firstImage(listings.homes.items) || images[1] || images[0];

  // Newest listing across categories, shown as a floating card on the image
  const latest = [...listings.land.items, ...listings.homes.items, ...listings.commercial.items]
    .filter((p: any) => p?.id)
    .sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())[0];

  const search = () => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('search', query.trim());
    if (category) params.set('type', CATEGORY_TYPES[category].join(','));
    router.push(`/properties${params.toString() ? `?${params}` : ''}`);
  };

  const totalListings = listings.land.total + listings.homes.total + listings.commercial.total;
  const bigStat = headlineStat?.value
    ? { value: headlineStat.value, label: headlineStat.label }
    : { value: loading ? '–' : String(totalListings), label: 'Properties listed right now' };

  return (
    <section className="relative isolate overflow-hidden pb-12 pt-24 md:pb-16 md:pt-28" style={{ backgroundColor: NOTCH_BG }}>
      {/* Faint glow so the dark green isn't flat */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-40 -top-24 h-[480px] w-[480px] rounded-full bg-primary/20 blur-[140px]" />
        <div className="absolute -right-32 bottom-0 h-[380px] w-[380px] rounded-full bg-primary-900/40 blur-[120px]" />
      </div>

      <div className="container mx-auto max-w-7xl px-4">
        {/* ── Main image panel ── */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="relative min-h-[540px] overflow-hidden rounded-[1.75rem] sm:min-h-[560px] md:min-h-[600px] md:rounded-[2.25rem]"
        >
          {images.map((src, i) => (
            <div key={src} className="absolute inset-0 transition-all duration-[1200ms] ease-out"
              style={{ opacity: i === slide ? 1 : 0, transform: i === slide ? 'scale(1)' : 'scale(1.04)' }}>
              <Image src={src} alt={`${companyName} showcase ${i + 1}`} fill sizes="(min-width:1280px) 1250px, 100vw" className="object-cover" priority={i === 0} />
            </div>
          ))}
          {/* Darken the left/bottom so the headline reads on any photo */}
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/10 md:via-black/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />

          {/* Festive season: fireworks over the photo, under the headline */}
          {festive && festiveSettings.fireworksEnabled && (
            <>
              {/* a dusk sky so the fireworks glow like they would at night */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#060b24]/70 via-[#0a1033]/35 to-transparent" />
              <Fireworks />
            </>
          )}

          {/* Category tabs cut into the top-right corner */}
          <div
            className="absolute right-0 top-0 z-10 flex gap-1.5 rounded-bl-[1.5rem] pb-2.5 pl-2.5 sm:gap-2 sm:pb-3 sm:pl-3"
            style={{ backgroundColor: NOTCH_BG }}
            role="tablist"
            aria-label="Property category"
          >
            <NotchCorner className="right-full top-0" />
            <NotchCorner className="right-0 top-full" />
            {TABS.map(({ value, label }) => (
              <button
                key={value || 'all'}
                type="button"
                role="tab"
                aria-selected={category === value}
                onClick={() => setCategory(value)}
                className={`rounded-full px-3.5 py-2 text-xs font-medium transition-all sm:px-6 sm:py-2.5 sm:text-sm ${
                  category === value
                    ? 'bg-white text-[#0a2615] shadow'
                    : `${CARD_BG} text-white/80 hover:bg-[#17492b] hover:text-white`
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Slide dots */}
          {images.length > 1 && (
            <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/30 px-2.5 py-2 backdrop-blur sm:bottom-auto sm:left-8 sm:top-7 sm:translate-x-0">
              {images.map((_, i) => (
                <button key={i} onClick={() => goTo(i)} aria-label={`Show image ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${i === slide ? 'w-5 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'}`} />
              ))}
            </div>
          )}

          {/* Headline + search */}
          <div className="relative z-[1] flex min-h-[540px] flex-col justify-center px-5 pb-8 pt-24 sm:min-h-[560px] sm:px-10 md:min-h-[600px] md:px-14">
            <motion.h1 variants={fadeUp} initial="hidden" animate="show" custom={1}
              className="max-w-3xl text-[2.1rem] font-extrabold uppercase leading-[1.05] tracking-wide text-white sm:text-5xl lg:text-[4rem]">
              {heroTitle}{' '}
              {/* The leaf's lime from the logo */}
              <span className="text-[#b2dc55]">{heroTitleAccent}</span>
            </motion.h1>

            <motion.p variants={fadeUp} initial="hidden" animate="show" custom={2}
              className="mt-4 max-w-lg text-sm leading-relaxed text-white/75 sm:text-base">
              {heroSubtitle}
            </motion.p>

            <motion.div variants={fadeUp} initial="hidden" animate="show" custom={3}
              className="mt-7 flex w-full max-w-lg items-center gap-1.5 rounded-full bg-white p-1.5 shadow-2xl shadow-black/30">
              <label className="flex min-w-0 flex-1 items-center gap-2 pl-3">
                <MapPin className="h-4 w-4 shrink-0 text-primary" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && search()}
                  placeholder={category === 'land' ? 'Where do you want land?' : category === 'homes' ? 'Where do you want to live?' : 'City, area or estate…'}
                  aria-label="Search location"
                  className="w-full bg-transparent py-2 text-sm text-gray-800 outline-none placeholder:text-gray-400"
                />
              </label>
              <button
                type="button"
                onClick={search}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#0f3d22] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary sm:px-5"
              >
                <Search className="h-4 w-4" /> <span className="hidden sm:inline">Search</span>
              </button>
            </motion.div>
          </div>

          {/* Latest listing, bottom-right */}
          {latest && (
            <Link href={propertyHref(latest)}
              className="group absolute bottom-5 right-5 z-10 hidden w-[300px] items-center gap-3 rounded-2xl border border-white/15 bg-black/35 p-2.5 shadow-xl backdrop-blur-md transition-transform hover:-translate-y-0.5 md:flex lg:bottom-7 lg:right-7">
              <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-[#113a22]">
                {latest.images?.[0] ? (
                  <Image src={abs(latest.images[0])} alt="" fill sizes="64px" className="object-cover" />
                ) : (
                  <LandPlot className="m-auto h-full w-6 text-white/70" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-white/60">Latest · {CATEGORY_LABELS[categoryOf(latest.type)]}</p>
                <p className="truncate text-sm font-semibold text-white">{latest.title}</p>
                <p className="truncate text-xs text-white/60">{[latest.city, latest.state].filter(Boolean).join(', ')}</p>
              </div>
              <span className="flex h-12 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#0a2615]">
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          )}
        </motion.div>

        {/* ── Cards row ── */}
        <motion.div variants={fadeUp} initial="hidden" animate="show" custom={4}
          className="mt-4 grid gap-4 md:grid-cols-[1.35fr_1fr_1fr]">
          {/* Land */}
          <Link href={`/properties?type=${CATEGORY_TYPES.land.join(',')}`}
            className={`group flex min-h-[190px] overflow-hidden rounded-[1.5rem] ${CARD_BG} transition-colors hover:bg-[#15442a]`}>
            <div className="relative w-2/5 shrink-0">
              <Image src={landImage} alt="" fill sizes="(min-width:768px) 20vw, 40vw" className="object-cover" />
            </div>
            <div className="flex flex-1 flex-col justify-between gap-4 p-5">
              <p className="text-lg leading-snug text-white/85 sm:text-xl">
                Land ready for
                <br />
                <span className="font-bold text-white">your next build</span>
              </p>
              <div className="flex items-center gap-2 text-white/60">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/30">
                  <LandPlot className="h-4 w-4 text-white" />
                </span>
                <span className="text-xs tracking-widest">›››</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/30">
                  <MapPin className="h-4 w-4 text-white" />
                </span>
                <span className="ml-auto text-sm font-semibold text-white">
                  {loading ? '–' : listings.land.total} <span className="font-normal text-white/60">plots</span>
                </span>
              </div>
            </div>
          </Link>

          {/* Headline stat */}
          <Link href="/properties"
            className={`group relative flex min-h-[190px] flex-col overflow-hidden rounded-[1.5rem] ${CARD_BG} p-5 transition-colors hover:bg-[#15442a]`}>
            <span className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/40 text-white transition-transform group-hover:rotate-45">
              <ArrowUpRight className="h-4 w-4" />
            </span>
            <p className="text-3xl font-bold text-white">{bigStat.value}</p>
            <p className="mt-1 max-w-[70%] text-xs leading-snug text-white/65">{bigStat.label}</p>
            <div className="mt-auto flex gap-2 pt-4">
              <span className="rounded-full bg-black/30 px-3 py-1.5 text-xs text-white/80">
                {loading ? '–' : listings.land.total} land
              </span>
              <span className="rounded-full bg-black/30 px-3 py-1.5 text-xs text-white/80">
                {loading ? '–' : listings.homes.total} apartments
              </span>
            </div>
          </Link>

          {/* Apartments */}
          <Link href={`/properties?type=${CATEGORY_TYPES.homes.join(',')}`}
            className="group relative min-h-[190px] overflow-hidden rounded-[1.5rem] bg-[#113a22]">
            <Image src={homesImage} alt="" fill sizes="(min-width:768px) 25vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
            {/* Hotspot markers */}
            {[['left-[22%] top-[38%]'], ['right-[24%] top-[18%]'], ['right-[30%] bottom-[34%]']].map(([pos]) => (
              <span key={pos} aria-hidden className={`absolute ${pos} flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#0a2615] shadow`}>
                <Plus className="h-3.5 w-3.5" />
              </span>
            ))}
            <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 text-sm font-semibold text-white">
              <Home className="h-4 w-4" /> Apartments
            </span>
            <span className="absolute bottom-3 right-3 rounded-xl bg-white px-5 py-2 text-sm font-semibold text-[#0a2615] shadow">
              View
            </span>
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
