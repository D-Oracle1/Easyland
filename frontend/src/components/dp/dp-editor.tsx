'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Move, Save, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { DpShell, useRequireCreator } from './dp-shell';
import { DP_FONT_FAMILIES, DP_FONT_OPTIONS } from './dp-fonts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  DEFAULT_LAYOUT, DP_CATEGORIES, dpFetch, ensureFont, loadImage, nameBox, photoSlot, renderDp, uploadDpImage,
  type DpBanner, type DpFont, type DpLayout,
} from '@/lib/dp';

type DragTarget = { kind: 'photo' | 'name'; x: number; y: number; sx: number; sy: number };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function DpEditor({ bannerId }: { bannerId?: string }) {
  const router = useRouter();
  const { ready } = useRequireCreator();
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [layout, setLayout] = useState<DpLayout>(DEFAULT_LAYOUT);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [slug, setSlug] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [sampleName, setSampleName] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(!!bannerId);
  const [fontTick, setFontTick] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const drag = useRef<DragTarget | null>(null);

  // Editing an existing banner
  useEffect(() => {
    if (!ready || !bannerId) return;
    (async () => {
      try {
        const b = await dpFetch<DpBanner>(`/my/banners/${bannerId}`);
        setTitle(b.title);
        setDescription(b.description || '');
        setCategory(b.category || '');
        setSlug(b.slug);
        setIsPublished(b.isPublished !== false);
        setLayout({ photo: { ...DEFAULT_LAYOUT.photo, ...b.layout.photo }, name: { ...DEFAULT_LAYOUT.name, ...b.layout.name } });
        setImageUrl(b.imageUrl);
        setImg(await loadImage(b.imageUrl));
      } catch (e: any) {
        toast.error(e?.message || 'Could not load this banner');
        router.replace('/dp/my');
      } finally {
        setLoadingExisting(false);
      }
    })();
  }, [ready, bannerId, router]);

  useEffect(() => {
    void ensureFont(layout, DP_FONT_FAMILIES).then(() => setFontTick((n) => n + 1));
  }, [layout.name.font, layout.name.bold]); // eslint-disable-line react-hooks/exhaustive-deps

  const renderOpts = useCallback(
    () => img && { banner: img, layout, fonts: DP_FONT_FAMILIES, name: sampleName, placeholders: true, guides: true },
    [img, layout, sampleName],
  );

  useEffect(() => {
    const o = renderOpts();
    if (o && canvasRef.current) renderDp(canvasRef.current, o);
  }, [renderOpts, fontTick]);

  const chooseImage = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { toast.error('Use a JPG, PNG or WebP image'); return; }
    const local = await loadImage(URL.createObjectURL(file), false).catch(() => null);
    if (!local) { toast.error("This image couldn't be opened"); return; }
    if (Math.min(local.naturalWidth, local.naturalHeight) < 200) { toast.error('Image is too small — use at least 1080 × 1080 px'); return; }
    if (Math.max(local.naturalWidth, local.naturalHeight) > 8000) { toast.error('Image is too large — keep it under 8000 px'); return; }
    if (Math.min(local.naturalWidth, local.naturalHeight) < 800) toast.message('Tip: images of 1080 px or more give sharper DPs');
    setImg(local);
    setImageUrl('');
    setUploading(true);
    try {
      setImageUrl(await uploadDpImage(file));
    } catch (e: any) {
      toast.error(e?.message || 'Upload failed');
      setImg(null);
    } finally {
      setUploading(false);
    }
  };

  // Drag the photo area or the name on the preview
  const toCanvas = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height, r };
  };
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    const o = renderOpts();
    if (!c || !o) return;
    const p = toCanvas(e);
    const slot = photoSlot(layout, c.width, c.height);
    const box = nameBox(c.getContext('2d')!, o, c.width, c.height);
    const pad = c.width * 0.02;
    const inName = p.x >= box.left - pad && p.x <= box.left + box.width + pad && p.y >= box.top - pad && p.y <= box.top + box.height + pad;
    const inPhoto = Math.hypot(p.x - slot.cx, p.y - slot.cy) <= slot.r;
    const kind = inName ? 'name' : inPhoto ? 'photo' : null;
    if (!kind) return;
    c.setPointerCapture(e.pointerId);
    drag.current = { kind, x: e.clientX, y: e.clientY, sx: layout[kind].x, sy: layout[kind].y };
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    const c = canvasRef.current;
    if (!d || !c) return;
    const r = c.getBoundingClientRect();
    const x = clamp01(d.sx + (e.clientX - d.x) / r.width);
    const y = clamp01(d.sy + (e.clientY - d.y) / r.height);
    setLayout((l) => ({ ...l, [d.kind]: { ...l[d.kind], x, y } }));
  };
  const onUp = () => { drag.current = null; };

  const setPhoto = (patch: Partial<DpLayout['photo']>) => setLayout((l) => ({ ...l, photo: { ...l.photo, ...patch } }));
  const setName = (patch: Partial<DpLayout['name']>) => setLayout((l) => ({ ...l, name: { ...l.name, ...patch } }));

  const save = async () => {
    if (!img || !imageUrl) { toast.error('Upload a banner image first'); return; }
    if (!title.trim()) { toast.error('Give your banner a title'); return; }
    setSaving(true);
    try {
      const body = {
        title: title.trim(),
        description: description.trim() || undefined,
        category: category || undefined,
        slug: slug.trim().toLowerCase() || undefined,
        imageUrl,
        width: img.naturalWidth,
        height: img.naturalHeight,
        layout,
        isPublished,
      };
      const res = bannerId
        ? await dpFetch<{ slug: string }>(`/my/banners/${bannerId}`, { method: 'PUT', json: body })
        : await dpFetch<{ slug: string }>('/my/banners', { method: 'POST', json: body });
      toast.success(bannerId ? 'Banner updated' : 'Banner published — share your link!');
      router.push(`/dp/my?created=${encodeURIComponent(res.slug)}`);
    } catch (e: any) {
      toast.error(e?.message || 'Could not save the banner');
    } finally {
      setSaving(false);
    }
  };

  if (!ready || loadingExisting) {
    return (
      <DpShell title={bannerId ? 'Edit banner' : 'Create a DP banner'}>
        <div className="flex justify-center py-24"><Loader2 className="h-7 w-7 animate-spin text-slate-400" /></div>
      </DpShell>
    );
  }

  return (
    <DpShell
      title={bannerId ? 'Edit banner' : 'Create a DP banner'}
      subtitle="Upload your design, place the photo and name, then publish and share the link."
    >
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={(e) => { void chooseImage(e.target.files?.[0]); e.target.value = ''; }} />

      {!img ? (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white px-6 py-20 text-center hover:border-primary dark:border-white/15 dark:bg-white/5"
        >
          <ImagePlus className="mb-3 h-10 w-10 text-primary" />
          <span className="text-lg font-bold text-slate-900 dark:text-white">Upload your banner design</span>
          <span className="mt-1 max-w-md text-sm text-slate-500">
            JPG, PNG or WebP, up to 15 MB. Square (1080 × 1080) works best. Leave space for the photo and the name —
            or use a PNG with a transparent window for the photo.
          </span>
        </button>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#fff_0%_50%)] bg-[length:20px_20px] dark:border-white/10">
              <canvas
                ref={canvasRef}
                className="block h-auto w-full cursor-move touch-none select-none"
                onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1"><Move className="h-3.5 w-3.5" /> Drag the <b className="text-green-600">green</b> photo area and the <b className="text-amber-500">yellow</b> name to position them</span>
              <Button size="sm" variant="outline" className="ml-auto rounded-full" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Upload className="mr-1.5 h-3.5 w-3.5" />}
                {uploading ? 'Uploading…' : 'Replace image'}
              </Button>
            </div>
          </div>

          <div className="space-y-5">
            <Section title="Photo area">
              <div className="flex gap-2">
                {(['circle', 'square'] as const).map((s) => (
                  <Chip key={s} active={layout.photo.shape === s} onClick={() => setPhoto({ shape: s })}>{s === 'circle' ? 'Circle' : 'Square'}</Chip>
                ))}
              </div>
              <Slider label="Size" min={0.08} max={0.9} step={0.005} value={layout.photo.size} onChange={(v) => setPhoto({ size: v })} />
              <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={layout.photo.behind} onChange={(e) => setPhoto({ behind: e.target.checked })} />
                <span>Put the photo <b>behind</b> the banner (for PNG designs with a transparent window)</span>
              </label>
            </Section>

            <Section title="Name">
              <Input value={sampleName} onChange={(e) => setSampleName(e.target.value)} placeholder="Preview with a name, e.g. Ada Okafor" maxLength={60} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="mb-1 block text-xs">Font</Label>
                  <select
                    value={layout.name.font}
                    onChange={(e) => setName({ font: e.target.value as DpFont })}
                    className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                  >
                    {DP_FONT_OPTIONS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                  </select>
                </div>
                <div>
                  <Label className="mb-1 block text-xs">Colour</Label>
                  <input type="color" value={layout.name.color} onChange={(e) => setName({ color: e.target.value })}
                    className="h-9 w-full cursor-pointer rounded-md border border-input bg-background p-1" />
                </div>
              </div>
              <Slider label="Text size" min={0.02} max={0.15} step={0.001} value={layout.name.size} onChange={(v) => setName({ size: v })} />
              <div className="flex flex-wrap gap-2">
                {(['left', 'center', 'right'] as const).map((a) => (
                  <Chip key={a} active={layout.name.align === a} onClick={() => setName({ align: a })}>{a[0].toUpperCase() + a.slice(1)}</Chip>
                ))}
                <Chip active={layout.name.bold} onClick={() => setName({ bold: !layout.name.bold })}>Bold</Chip>
                <Chip active={layout.name.uppercase} onClick={() => setName({ uppercase: !layout.name.uppercase })}>CAPS</Chip>
              </div>
            </Section>

            <Section title="Details">
              <div>
                <Label className="mb-1 block text-xs">Title *</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="e.g. Easyland Christmas Party 2026" />
              </div>
              <div>
                <Label className="mb-1 block text-xs">Description</Label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={3} placeholder="Tell people what the banner is for" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="mb-1 block text-xs">Category</Label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
                    <option value="">Choose…</option>
                    {DP_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <Label className="mb-1 block text-xs">Custom link (optional)</Label>
                  <div className="flex items-center rounded-md border border-input bg-background pl-2 text-sm">
                    <span className="whitespace-nowrap text-slate-400">/dp/</span>
                    <input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                      maxLength={40} placeholder="auto" className="h-9 w-full bg-transparent px-1 outline-none" />
                  </div>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input type="checkbox" className="h-4 w-4 accent-primary" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
                Published (visible on Discover and via the link)
              </label>
            </Section>

            <div className="flex gap-3">
              <Button variant="outline" className="rounded-full" asChild><Link href="/dp/my">Cancel</Link></Button>
              <Button className="flex-1 rounded-full" size="lg" onClick={save} disabled={saving || uploading || !imageUrl}>
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                {uploading ? 'Uploading image…' : bannerId ? 'Save changes' : 'Publish banner'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </DpShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-white/5">
      <p className="text-sm font-bold text-slate-900 dark:text-white">{title}</p>
      {children}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={cn('rounded-full border px-3 py-1 text-xs font-semibold',
        active ? 'border-primary bg-primary text-white' : 'border-slate-200 text-slate-600 dark:border-white/15 dark:text-slate-300')}>
      {children}
    </button>
  );
}

function Slider({ label, value, onChange, min, max, step }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-slate-500">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-primary" />
    </label>
  );
}
