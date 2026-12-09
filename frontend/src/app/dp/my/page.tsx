'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Copy, ExternalLink, Eye, EyeOff, Loader2, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { DpShell, useRequireCreator } from '@/components/dp/dp-shell';
import { Button } from '@/components/ui/button';
import { dpFetch, dpLink, type DpBanner } from '@/lib/dp';

function MyBanners() {
  const { ready } = useRequireCreator();
  const params = useSearchParams();
  const created = params.get('created');
  const [items, setItems] = useState<DpBanner[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setItems(await dpFetch<DpBanner[]>('/my/banners'));
    } catch (e: any) {
      toast.error(e?.message || 'Could not load your banners');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (ready) void load(); }, [ready, load]);

  const copy = async (slug: string) => {
    await navigator.clipboard.writeText(dpLink(slug)).catch(() => undefined);
    toast.success('Link copied — share it on WhatsApp, Instagram or anywhere');
  };

  const remove = async (b: DpBanner) => {
    if (!window.confirm(`Delete "${b.title}"? Its link will stop working.`)) return;
    try {
      await dpFetch(`/my/banners/${b.id}`, { method: 'DELETE' });
      setItems((list) => list.filter((x) => x.id !== b.id));
      toast.success('Banner deleted');
    } catch (e: any) {
      toast.error(e?.message || 'Could not delete');
    }
  };

  return (
    <DpShell title="My banners" subtitle="Share your links and watch the DPs roll in.">
      {created && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center">
          <p className="text-sm text-slate-800 dark:text-slate-200">
            🎉 Your banner is live at <b className="break-all">{dpLink(created)}</b>
          </p>
          <Button size="sm" className="rounded-full sm:ml-auto" onClick={() => copy(created)}><Copy className="mr-1.5 h-4 w-4" /> Copy link</Button>
        </div>
      )}
      {!ready || loading ? (
        <div className="flex justify-center py-24"><Loader2 className="h-7 w-7 animate-spin text-slate-400" /></div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-white/15 dark:bg-white/5">
          <p className="font-semibold text-slate-800 dark:text-white">You haven&apos;t created a banner yet</p>
          <Button asChild className="mt-4 rounded-full"><Link href="/dp/new"><Plus className="mr-1.5 h-4 w-4" /> Create your first banner</Link></Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((b) => (
            <div key={b.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">
              <div className="relative aspect-square bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.imageUrl} alt={b.title} className="h-full w-full object-cover" />
                {(b.isHidden || b.isPublished === false) && (
                  <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold text-white">
                    {b.isHidden ? 'Hidden by Easyland' : 'Draft'}
                  </span>
                )}
              </div>
              <div className="p-4">
                <p className="line-clamp-1 font-bold text-slate-900 dark:text-white">{b.title}</p>
                <p className="line-clamp-1 text-xs text-slate-500">/dp/{b.slug}</p>
                <div className="mt-2 flex gap-4 text-sm text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" /> {b.uses} DPs</span>
                  <span className="inline-flex items-center gap-1">{b.isPublished === false ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {b.views} views</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" className="rounded-full" onClick={() => copy(b.slug)}><Copy className="mr-1 h-3.5 w-3.5" /> Link</Button>
                  <Button size="sm" variant="outline" className="rounded-full" asChild><Link href={`/dp/${b.slug}`}><ExternalLink className="mr-1 h-3.5 w-3.5" /> Open</Link></Button>
                  <Button size="sm" variant="outline" className="rounded-full" asChild><Link href={`/dp/edit/${b.id}`}><Pencil className="mr-1 h-3.5 w-3.5" /> Edit</Link></Button>
                  <Button size="sm" variant="ghost" className="rounded-full text-red-600 hover:text-red-700" onClick={() => remove(b)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </DpShell>
  );
}

export default function MyBannersPage() {
  return <Suspense><MyBanners /></Suspense>;
}
