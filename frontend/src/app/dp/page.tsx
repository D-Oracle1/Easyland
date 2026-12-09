'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Eye, Loader2, Plus, Search, Sparkles, Users, ImagePlus, Type, Download } from 'lucide-react';
import { DpShell } from '@/components/dp/dp-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { DP_CATEGORIES, dpFetch, type DpBanner } from '@/lib/dp';

const STEPS = [
  { icon: ImagePlus, title: 'Pick a banner', text: 'Choose an event, campaign or celebration banner.' },
  { icon: Type, title: 'Add photo & name', text: 'Your photo stays on your device — it is never uploaded.' },
  { icon: Download, title: 'Download & share', text: 'Save your DP and post it on WhatsApp, Instagram or Facebook.' },
];

export default function DpDiscoverPage() {
  const [items, setItems] = useState<DpBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<'latest' | 'trending'>('trending');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ sort, limit: '24' });
      if (category) params.set('category', category);
      if (query) params.set('search', query);
      const res = await dpFetch<{ items: DpBanner[] }>(`/banners?${params}`);
      setItems(res.items);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [sort, category, query]);

  useEffect(() => { void load(); }, [load]);

  return (
    <DpShell
      title={<>Make your <span className="text-lime-300">DP</span> in seconds</>}
      subtitle="Add your photo and name to an event banner, then download and share it. Organisers: create a banner and share one link."
      heroExtra={
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="rounded-full bg-white text-primary hover:bg-white/90">
            <Link href="/dp/new"><Plus className="mr-1.5 h-4 w-4" /> Create a banner</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-full border-white/40 bg-transparent text-white hover:bg-white/10">
            <a href="#banners">Browse banners</a>
          </Button>
        </div>
      }
    >
      <section className="mb-10 grid gap-4 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/5">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="h-5 w-5" />
            </div>
            <p className="font-bold text-slate-900 dark:text-white">{i + 1}. {title}</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{text}</p>
          </div>
        ))}
      </section>

      <section id="banners" className="scroll-mt-24">
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex gap-1 rounded-full bg-white p-1 shadow-sm ring-1 ring-slate-200 dark:bg-white/5 dark:ring-white/10">
            {(['trending', 'latest'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSort(s)}
                className={cn('rounded-full px-4 py-1.5 text-sm font-semibold capitalize', sort === s ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-300')}
              >
                {s}
              </button>
            ))}
          </div>
          <form
            className="relative flex-1 md:max-w-sm md:ml-auto"
            onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); }}
          >
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search banners…" className="rounded-full pl-9" />
          </form>
        </div>

        <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
          {['', ...DP_CATEGORIES].map((c) => (
            <button
              key={c || 'all'}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                'whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold',
                category === c ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300',
              )}
            >
              {c || 'All'}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-white/15 dark:bg-white/5">
            <Sparkles className="mx-auto mb-3 h-8 w-8 text-primary" />
            <p className="font-semibold text-slate-800 dark:text-white">No banners {query || category ? 'match your search' : 'yet'}</p>
            <p className="mt-1 text-sm text-slate-500">Be the first — create a banner for your event.</p>
            <Button asChild className="mt-4 rounded-full"><Link href="/dp/new">Create a banner</Link></Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {items.map((b) => <BannerCard key={b.id} banner={b} />)}
          </div>
        )}
      </section>
    </DpShell>
  );
}

function BannerCard({ banner }: { banner: DpBanner }) {
  return (
    <Link
      href={`/dp/${banner.slug}`}
      className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-white/5"
    >
      <div className="aspect-square overflow-hidden bg-slate-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={banner.imageUrl} alt={banner.title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-[1.03]" />
      </div>
      <div className="p-3">
        <p className="line-clamp-1 font-semibold text-slate-900 dark:text-white">{banner.title}</p>
        <p className="line-clamp-1 text-xs text-slate-500">by {banner.creator?.name || 'Organiser'}</p>
        <div className="mt-2 flex gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {banner.uses}</span>
          <span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {banner.views}</span>
        </div>
      </div>
    </Link>
  );
}
