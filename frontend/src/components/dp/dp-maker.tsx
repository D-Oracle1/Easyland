'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera, Check, Copy, Download, Loader2, Lock, Move, RefreshCw, Share2, Users, ZoomIn,
} from 'lucide-react';
import { toast } from 'sonner';
import { DpShell } from './dp-shell';
import { DP_FONT_FAMILIES } from './dp-fonts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  canvasToBlob, dpFetch, dpLink, ensureFont, loadImage, photoSlot, renderDp, type DpBanner, type DpPhoto,
} from '@/lib/dp';

const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function DpMaker({ slug }: { slug: string }) {
  const [banner, setBanner] = useState<DpBanner | null>(null);
  const [bannerImg, setBannerImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState<DpPhoto | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ url: string; blob: Blob } | null>(null);
  const [fontsReady, setFontsReady] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  // Load the banner + its image
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const b = await dpFetch<DpBanner>(`/banners/${encodeURIComponent(slug)}`);
        const img = await loadImage(b.imageUrl);
        await ensureFont(b.layout, DP_FONT_FAMILIES);
        if (cancelled) return;
        setBanner(b);
        setBannerImg(img);
        setFontsReady((n) => n + 1);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'This banner could not be loaded');
      }
    })();
    return () => { cancelled = true; };
  }, [slug]);

  const draw = useCallback(() => {
    if (!banner || !bannerImg || !canvasRef.current) return;
    renderDp(canvasRef.current, {
      banner: bannerImg, layout: banner.layout, fonts: DP_FONT_FAMILIES, name, photo, placeholders: true,
    });
  }, [banner, bannerImg, name, photo]);

  useEffect(() => { draw(); }, [draw, fontsReady, result]);

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Choose an image file'); return; }
    try {
      const img = await loadImage(URL.createObjectURL(file), false); // stays on this device
      setPhoto({ img, zoom: 1, offsetX: 0, offsetY: 0 });
      setResult(null);
    } catch {
      toast.error("This photo couldn't be opened — try a JPG or PNG");
    }
  };

  // Drag inside the photo area to reposition the photo
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !banner) return;
    if (!photo) { fileRef.current?.click(); return; }
    const rect = canvas.getBoundingClientRect();
    const k = canvas.width / rect.width;
    const px = (e.clientX - rect.left) * k;
    const py = (e.clientY - rect.top) * k;
    const { cx, cy, r } = photoSlot(banner.layout, canvas.width, canvas.height);
    if (Math.hypot(px - cx, py - cy) > r * 1.15) return;
    canvas.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: photo.offsetX, oy: photo.offsetY };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!drag.current || !canvas || !banner || !photo) return;
    const rect = canvas.getBoundingClientRect();
    const slotPx = banner.layout.photo.size * rect.width;
    const d = drag.current;
    setPhoto({ ...photo, offsetX: d.ox + (e.clientX - d.x) / slotPx, offsetY: d.oy + (e.clientY - d.y) / slotPx });
  };
  const onPointerUp = () => { drag.current = null; };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!banner || !bannerImg || !canvasRef.current) return;
    if (!photo) { toast.error('Add your photo first'); return; }
    if (!name.trim()) { toast.error('Enter your name'); return; }
    if (!PHONE_RE.test(phone.trim())) { toast.error('Enter a valid phone number'); return; }
    if (!EMAIL_RE.test(email.trim())) { toast.error('Enter a valid email address'); return; }
    setSubmitting(true);
    try {
      await dpFetch(`/banners/${encodeURIComponent(slug)}/participants`, {
        method: 'POST',
        json: { name: name.trim(), phone: phone.trim(), email: email.trim(), marketingConsent: consent },
      });
      // Final image: no hints or placeholders
      const out = document.createElement('canvas');
      renderDp(out, { banner: bannerImg, layout: banner.layout, fonts: DP_FONT_FAMILIES, name, photo });
      const blob = await canvasToBlob(out);
      setResult({ url: URL.createObjectURL(blob), blob });
      setBanner({ ...banner, uses: banner.uses + 1 });
    } catch (err: any) {
      toast.error(err?.message || 'Something went wrong — please try again');
    } finally {
      setSubmitting(false);
    }
  };

  const fileName = `${(banner?.slug || 'dp')}-${name.trim().replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'my'}-dp.jpg`;

  const share = async () => {
    if (!result || !banner) return;
    const file = new File([result.blob], fileName, { type: 'image/jpeg' });
    const text = `I just made my DP for ${banner.title}! Make yours: ${dpLink(banner.slug)}`;
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
    } catch { /* cancelled */ return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const copyLink = async () => {
    if (!banner) return;
    await navigator.clipboard.writeText(dpLink(banner.slug)).catch(() => undefined);
    toast.success('Link copied');
  };

  if (error) {
    return (
      <DpShell title="Banner not found" subtitle={error}>
        <div className="text-center">
          <Button asChild className="rounded-full"><Link href="/dp">Browse other banners</Link></Button>
        </div>
      </DpShell>
    );
  }

  return (
    <DpShell
      eyebrow={banner?.category || 'DP Maker'}
      title={banner?.title || 'Loading…'}
      subtitle={banner?.description || (banner ? `Created by ${banner.creator?.name || 'the organiser'}` : undefined)}
      heroExtra={banner ? (
        <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-white/80">
          <Users className="h-4 w-4" /> {banner.uses.toLocaleString()} {banner.uses === 1 ? 'person has' : 'people have'} made their DP
        </p>
      ) : undefined}
    >
      {!banner || !bannerImg ? (
        <div className="flex justify-center py-24"><Loader2 className="h-7 w-7 animate-spin text-slate-400" /></div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          {/* Preview */}
          <div>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10">
              {result ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={result.url} alt="Your DP" className="block h-auto w-full" />
              ) : (
                <canvas
                  ref={canvasRef}
                  className="block h-auto w-full touch-none select-none"
                  style={{ cursor: photo ? 'grab' : 'pointer' }}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                />
              )}
            </div>
            {!result && photo && (
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200 dark:bg-white/5 dark:ring-white/10">
                <ZoomIn className="h-4 w-4 shrink-0 text-slate-500" />
                <input
                  type="range" min={1} max={3} step={0.01} value={photo.zoom}
                  onChange={(e) => setPhoto({ ...photo, zoom: Number(e.target.value) })}
                  className="w-full accent-primary" aria-label="Zoom photo"
                />
                <span className="hidden items-center gap-1 whitespace-nowrap text-xs text-slate-500 sm:inline-flex">
                  <Move className="h-3.5 w-3.5" /> drag photo to adjust
                </span>
              </div>
            )}
          </div>

          {/* Form / result */}
          <div>
            {result ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-white/5">
                <div className="mb-4 flex items-center gap-2 text-lg font-bold text-primary">
                  <Check className="h-5 w-5" /> Your DP is ready!
                </div>
                <p className="mb-5 text-sm text-slate-600 dark:text-slate-400">
                  Download it and set it as your profile picture or status, then invite your friends to make theirs.
                </p>
                <div className="grid gap-2.5">
                  <Button asChild size="lg" className="rounded-full">
                    <a href={result.url} download={fileName}><Download className="mr-2 h-4 w-4" /> Download DP</a>
                  </Button>
                  <Button size="lg" variant="outline" className="rounded-full" onClick={share}>
                    <Share2 className="mr-2 h-4 w-4" /> Share
                  </Button>
                  <Button size="lg" variant="ghost" className="rounded-full" onClick={copyLink}>
                    <Copy className="mr-2 h-4 w-4" /> Copy banner link
                  </Button>
                  <Button size="lg" variant="ghost" className="rounded-full" onClick={() => setResult(null)}>
                    <RefreshCw className="mr-2 h-4 w-4" /> Edit my DP
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-white/5">
                <div>
                  <Label className="mb-1.5 block">Your photo</Label>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
                  <Button type="button" variant="outline" className="w-full rounded-xl" onClick={() => fileRef.current?.click()}>
                    <Camera className="mr-2 h-4 w-4" /> {photo ? 'Change photo' : 'Choose photo'}
                  </Button>
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
                    <Lock className="h-3 w-3" /> Your photo stays on your device — it is never uploaded.
                  </p>
                </div>
                <div>
                  <Label htmlFor="dp-name" className="mb-1.5 block">Name on your DP</Label>
                  <Input id="dp-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ada Okafor" autoComplete="name" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="dp-phone" className="mb-1.5 block">Phone number</Label>
                    <Input id="dp-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 000 0000" autoComplete="tel" />
                  </div>
                  <div>
                    <Label htmlFor="dp-email" className="mb-1.5 block">Email</Label>
                    <Input id="dp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Only your name and photo appear on the DP. Your phone and email are kept private by Easyland and never shown.
                </p>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-white/5 dark:text-slate-300">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary" />
                  <span>Yes, Easyland may send me property news and offers by phone, WhatsApp or email. I can opt out anytime.</span>
                </label>
                <Button type="submit" size="lg" className="w-full rounded-full" disabled={submitting}>
                  {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                  Generate my DP
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
    </DpShell>
  );
}
