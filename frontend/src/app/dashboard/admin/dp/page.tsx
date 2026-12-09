'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Ban, Download, ExternalLink, Eye, EyeOff, Loader2, Search, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/dashboard/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, authFetch } from '@/lib/api';
import { cn } from '@/lib/utils';

interface Participant {
  id: string; name: string; phone: string; email: string; marketingConsent: boolean; bannerTitle: string; createdAt: string;
}
interface AdminBanner {
  id: string; slug: string; title: string; imageUrl: string; uses: number; views: number; isPublished: boolean; isHidden: boolean;
  createdAt: string; creator: { id: string; name: string; email: string; isBlocked: boolean };
}
interface Creator {
  id: string; name: string; email: string; phone?: string | null; isBlocked: boolean; createdAt: string; lastLoginAt?: string | null;
  _count: { banners: number };
}

const unwrap = <T,>(res: any): T => (res && typeof res === 'object' && 'data' in res && !('items' in res) ? res.data : res);
const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—');

type Tab = 'participants' | 'banners' | 'creators';

export default function DpAdminPage() {
  const [tab, setTab] = useState<Tab>('participants');
  const [summary, setSummary] = useState<{ creators: number; banners: number; participants: number; consented: number } | null>(null);

  useEffect(() => {
    api.get<any>('/dp/admin/summary').then((r) => setSummary(unwrap(r))).catch(() => undefined);
  }, []);

  const stats = [
    { label: 'People who made a DP', value: summary?.participants },
    { label: 'Agreed to marketing', value: summary?.consented },
    { label: 'Banners', value: summary?.banners },
    { label: 'Creators', value: summary?.creators },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader title="DP Maker" description="Contacts collected from easylandng.com/dp, and banner moderation" />
        <Button variant="outline" asChild><Link href="/dp" target="_blank"><ExternalLink className="mr-2 h-4 w-4" /> Open DP Maker</Link></Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}><CardContent className="p-4">
            <p className="text-2xl font-bold">{s.value ?? '—'}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </CardContent></Card>
        ))}
      </div>

      <div className="flex gap-2">
        {(['participants', 'banners', 'creators'] as Tab[]).map((t) => (
          <Button key={t} size="sm" variant={tab === t ? 'default' : 'outline'} onClick={() => setTab(t)} className="capitalize">
            {t === 'participants' ? 'Contacts' : t}
          </Button>
        ))}
      </div>

      {tab === 'participants' && <Participants />}
      {tab === 'banners' && <Banners />}
      {tab === 'creators' && <Creators />}
    </div>
  );
}

function Participants() {
  const [items, setItems] = useState<Participant[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [consentOnly, setConsentOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const params = useCallback((extra: Record<string, string> = {}) => {
    const p = new URLSearchParams(extra);
    if (query) p.set('search', query);
    if (consentOnly) p.set('consent', 'yes');
    return p.toString();
  }, [query, consentOnly]);

  useEffect(() => {
    setLoading(true);
    api.get<any>(`/dp/admin/participants?${params({ page: String(page), limit: '50' })}`)
      .then((r) => {
        const d = unwrap<{ items: Participant[]; total: number; totalPages: number }>(r);
        setItems(d.items); setTotal(d.total); setTotalPages(Math.max(1, d.totalPages));
      })
      .catch(() => toast.error('Failed to load contacts'))
      .finally(() => setLoading(false));
  }, [params, page]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await authFetch(`/dp/admin/participants/export?${params()}`);
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `dp-contacts-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      toast.error('Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <form className="relative md:w-80" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); }}>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, phone, banner" className="pl-9" />
          </form>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={consentOnly} onChange={(e) => { setPage(1); setConsentOnly(e.target.checked); }} className="h-4 w-4 accent-primary" />
            Only people who agreed to marketing
          </label>
          <Button className="md:ml-auto" variant="outline" onClick={exportCsv} disabled={exporting || total === 0}>
            {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />} Export CSV ({total})
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">No contacts yet. They appear here as people make DPs.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted-foreground">
                <tr><th className="py-2 pr-4">Name</th><th className="pr-4">Phone</th><th className="pr-4">Email</th><th className="pr-4">Marketing</th><th className="pr-4">Banner</th><th>Date</th></tr>
              </thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p.id} className="border-t">
                    <td className="py-2 pr-4 font-medium">{p.name}</td>
                    <td className="pr-4 whitespace-nowrap"><a className="hover:underline" href={`tel:${p.phone}`}>{p.phone}</a></td>
                    <td className="pr-4"><a className="hover:underline" href={`mailto:${p.email}`}>{p.email}</a></td>
                    <td className="pr-4">{p.marketingConsent ? <Badge>Yes</Badge> : <Badge variant="outline">No</Badge>}</td>
                    <td className="pr-4 max-w-[220px] truncate">{p.bannerTitle}</td>
                    <td className="whitespace-nowrap text-muted-foreground">{fmt(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-end gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Banners() {
  const [items, setItems] = useState<AdminBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(() => {
    setLoading(true);
    api.get<any>('/dp/admin/banners').then((r) => setItems(unwrap(r))).catch(() => toast.error('Failed to load banners')).finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const toggleHidden = async (b: AdminBanner) => {
    try {
      await api.patch(`/dp/admin/banners/${b.id}/hidden`, { value: !b.isHidden });
      setItems((list) => list.map((x) => (x.id === b.id ? { ...x, isHidden: !b.isHidden } : x)));
      toast.success(b.isHidden ? 'Banner is visible again' : 'Banner hidden from the public');
    } catch { toast.error('Failed to update banner'); }
  };
  const remove = async (b: AdminBanner) => {
    if (!confirm(`Permanently delete "${b.title}"? Contacts collected from it are kept.`)) return;
    try {
      await api.delete(`/dp/admin/banners/${b.id}`);
      setItems((list) => list.filter((x) => x.id !== b.id));
      toast.success('Banner deleted');
    } catch { toast.error('Failed to delete banner'); }
  };

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (!items.length) return <p className="py-12 text-center text-sm text-muted-foreground">No banners yet.</p>;
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {items.map((b) => (
        <Card key={b.id} className={cn('overflow-hidden', b.isHidden && 'opacity-60')}>
          <div className="relative aspect-square bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.imageUrl} alt={b.title} className="h-full w-full object-cover" />
            {b.isHidden && <Badge className="absolute left-2 top-2 bg-red-600">Hidden</Badge>}
            {!b.isPublished && !b.isHidden && <Badge variant="secondary" className="absolute left-2 top-2">Draft</Badge>}
          </div>
          <CardContent className="space-y-1 p-3">
            <p className="truncate text-sm font-semibold">{b.title}</p>
            <p className="truncate text-xs text-muted-foreground">by {b.creator.name} · {b.creator.email}</p>
            <p className="flex items-center gap-3 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{b.uses}</span><span className="inline-flex items-center gap-1"><Eye className="h-3 w-3" />{b.views}</span></p>
            <div className="flex gap-1 pt-1">
              <Button size="icon" variant="ghost" className="h-8 w-8" asChild title="Open"><Link href={`/dp/${b.slug}`} target="_blank"><ExternalLink className="h-4 w-4" /></Link></Button>
              <Button size="icon" variant="ghost" className="h-8 w-8" title={b.isHidden ? 'Show' : 'Hide'} onClick={() => toggleHidden(b)}>
                {b.isHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </Button>
              <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600" title="Delete" onClick={() => remove(b)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function Creators() {
  const [items, setItems] = useState<Creator[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get<any>('/dp/admin/creators').then((r) => setItems(unwrap(r))).catch(() => toast.error('Failed to load creators')).finally(() => setLoading(false));
  }, []);
  const toggle = async (c: Creator) => {
    try {
      await api.patch(`/dp/admin/creators/${c.id}/blocked`, { value: !c.isBlocked });
      setItems((list) => list.map((x) => (x.id === c.id ? { ...x, isBlocked: !c.isBlocked } : x)));
      toast.success(c.isBlocked ? 'Creator unblocked' : 'Creator blocked — their banners are hidden');
    } catch { toast.error('Failed to update creator'); }
  };
  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (!items.length) return <p className="py-12 text-center text-sm text-muted-foreground">No creators yet.</p>;
  return (
    <Card><CardContent className="overflow-x-auto p-4">
      <table className="w-full text-sm">
        <thead className="text-left text-xs uppercase text-muted-foreground">
          <tr><th className="py-2 pr-4">Name</th><th className="pr-4">Email</th><th className="pr-4">Phone</th><th className="pr-4">Banners</th><th className="pr-4">Joined</th><th className="pr-4">Last login</th><th /></tr>
        </thead>
        <tbody>
          {items.map((c) => (
            <tr key={c.id} className="border-t">
              <td className="py-2 pr-4 font-medium">{c.name} {c.isBlocked && <Badge variant="destructive" className="ml-1">Blocked</Badge>}</td>
              <td className="pr-4">{c.email}</td>
              <td className="pr-4">{c.phone || '—'}</td>
              <td className="pr-4">{c._count.banners}</td>
              <td className="pr-4 whitespace-nowrap text-muted-foreground">{fmt(c.createdAt)}</td>
              <td className="pr-4 whitespace-nowrap text-muted-foreground">{fmt(c.lastLoginAt)}</td>
              <td><Button size="sm" variant="outline" onClick={() => toggle(c)}><Ban className="mr-1 h-3.5 w-3.5" />{c.isBlocked ? 'Unblock' : 'Block'}</Button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </CardContent></Card>
  );
}
