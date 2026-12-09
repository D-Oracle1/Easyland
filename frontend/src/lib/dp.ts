/**
 * DP Maker (easylandng.com/dp): API client, types and the canvas renderer
 * shared by the banner editor and the visitor's "make my DP" page.
 *
 * Creator sessions use their own HttpOnly cookie (set by /dp/auth/*), so these
 * calls deliberately do NOT use authFetch — a 401 here must never log a staff
 * member out of the dashboard.
 */
import { apiUrl, getTenantId } from './api';

export type DpShape = 'circle' | 'square';
export type DpFont = 'montserrat' | 'poppins' | 'playfair' | 'dancing' | 'bebas';
export type DpAlign = 'left' | 'center' | 'right';

export interface DpLayout {
  photo: { x: number; y: number; size: number; shape: DpShape; behind: boolean };
  name: { x: number; y: number; size: number; color: string; font: DpFont; bold: boolean; align: DpAlign; uppercase: boolean };
}

export interface DpBanner {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  category?: string | null;
  imageUrl: string;
  width: number;
  height: number;
  layout: DpLayout;
  views: number;
  uses: number;
  createdAt: string;
  creator?: { name: string };
  isPublished?: boolean;
  isHidden?: boolean;
}

export interface DpCreator { id: string; name: string; email: string; phone?: string | null }

export const DP_CATEGORIES = [
  'Events', 'Business', 'Church & Faith', 'Celebration', 'Education', 'Graduation',
  'Real Estate', 'Music', 'Sports', 'Social', 'Campaign', 'Other',
];

export const DEFAULT_LAYOUT: DpLayout = {
  photo: { x: 0.5, y: 0.42, size: 0.38, shape: 'circle', behind: false },
  name: { x: 0.5, y: 0.82, size: 0.055, color: '#ffffff', font: 'montserrat', bold: true, align: 'center', uppercase: false },
};

export class DpError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

/** Same-origin call to /api/v1/dp/... with the tenant header; unwraps { data }. */
export async function dpFetch<T = any>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const tenant = getTenantId();
  if (tenant) headers.set('X-Company-ID', tenant);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(init.json);
  }
  const res = await fetch(apiUrl(`/dp${path}`), { ...init, body, headers, credentials: 'include' });
  const raw = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = Array.isArray(raw?.message) ? raw.message[0] : raw?.message;
    throw new DpError(msg || 'Something went wrong — please try again', res.status);
  }
  return (raw && typeof raw === 'object' && 'data' in raw ? raw.data : raw) as T;
}

/** Upload a banner image straight to storage (a one-file token from the API). */
export async function uploadDpImage(file: File): Promise<string> {
  const type = (file.type || '').toLowerCase();
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) {
    throw new DpError('Use a JPG, PNG or WebP image', 400);
  }
  if (file.size > 15 * 1024 * 1024) throw new DpError('Image is too large (max 15 MB)', 400);
  const { clientToken, pathname } = await dpFetch<{ clientToken: string; pathname: string }>('/my/upload-token', {
    method: 'POST',
    json: { filename: file.name, contentType: type, size: file.size },
  });
  const { put } = await import('@vercel/blob/client');
  const blob = await put(pathname, file, { access: 'public', token: clientToken, contentType: type });
  return blob.url;
}

// ─── Images ─────────────────────────────────────────────────────────────────

export function loadImage(src: string, crossOrigin = true): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = 'anonymous'; // keeps the canvas exportable
    img.onload = () => resolve(img);
    img.onerror = () => reject(new DpError('Could not load the image', 0));
    img.src = src;
  });
}

/** Largest side of the exported DP. */
export const MAX_OUTPUT = 2048;

export function outputSize(width: number, height: number) {
  const k = Math.min(1, MAX_OUTPUT / Math.max(width, height));
  return { w: Math.round(width * k), h: Math.round(height * k) };
}

export interface DpPhoto {
  img: HTMLImageElement;
  /** 1 = just covers the slot */
  zoom: number;
  /** pan, as a fraction of the slot size */
  offsetX: number;
  offsetY: number;
}

export interface RenderOptions {
  banner: HTMLImageElement;
  layout: DpLayout;
  fonts: Record<DpFont, string>;
  name: string;
  photo?: DpPhoto | null;
  /** Show "Your photo" / "Your Name" hints where nothing is filled in */
  placeholders?: boolean;
  /** Draw outlines around the editable areas (editor) */
  guides?: boolean;
}

export function photoSlot(layout: DpLayout, w: number, h: number) {
  const size = layout.photo.size * w;
  return { cx: layout.photo.x * w, cy: layout.photo.y * h, size, r: size / 2 };
}

function slotPath(ctx: CanvasRenderingContext2D, layout: DpLayout, w: number, h: number) {
  const { cx, cy, size, r } = photoSlot(layout, w, h);
  ctx.beginPath();
  if (layout.photo.shape === 'circle') ctx.arc(cx, cy, r, 0, Math.PI * 2);
  else ctx.rect(cx - size / 2, cy - size / 2, size, size);
}

function drawPhoto(ctx: CanvasRenderingContext2D, o: RenderOptions, w: number, h: number) {
  const { cx, cy, size } = photoSlot(o.layout, w, h);
  ctx.save();
  slotPath(ctx, o.layout, w, h);
  ctx.clip();
  if (o.photo) {
    const { img, zoom, offsetX, offsetY } = o.photo;
    const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight) * zoom;
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, cx - dw / 2 + offsetX * size, cy - dh / 2 + offsetY * size, dw, dh);
  } else if (o.placeholders) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
    // simple person silhouette
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(cx, cy - size * 0.1, size * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.36, size * 0.32, size * 0.26, 0, Math.PI, 0);
    ctx.fill();
  }
  ctx.restore();
}

export function nameFont(layout: DpLayout, fonts: Record<DpFont, string>, w: number) {
  const n = layout.name;
  const weight = n.font === 'bebas' ? 400 : n.bold ? 700 : 400;
  return { css: `${weight} ${Math.round(n.size * w)}px ${fonts[n.font]}`, px: Math.round(n.size * w), weight };
}

/** Bounding box of the name text, for hit-testing in the editor. */
export function nameBox(ctx: CanvasRenderingContext2D, o: RenderOptions, w: number, h: number) {
  const n = o.layout.name;
  const text = displayName(o, true);
  const { css, px } = nameFont(o.layout, o.fonts, w);
  ctx.font = css;
  const tw = Math.min(ctx.measureText(text).width, w * 0.94);
  const x = n.x * w;
  const left = n.align === 'center' ? x - tw / 2 : n.align === 'right' ? x - tw : x;
  return { left, top: n.y * h - px * 0.65, width: tw, height: px * 1.3 };
}

function displayName(o: RenderOptions, forMeasure = false) {
  let text = o.name.trim() || (o.placeholders || forMeasure ? 'Your Name' : '');
  if (o.layout.name.uppercase) text = text.toUpperCase();
  return text;
}

/** Draw the banner, photo and name onto `canvas` at the output resolution. */
export function renderDp(canvas: HTMLCanvasElement, o: RenderOptions) {
  const { w, h } = outputSize(o.banner.naturalWidth, o.banner.naturalHeight);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  if (o.layout.photo.behind) {
    drawPhoto(ctx, o, w, h);
    ctx.drawImage(o.banner, 0, 0, w, h);
  } else {
    ctx.drawImage(o.banner, 0, 0, w, h);
    drawPhoto(ctx, o, w, h);
  }

  const text = displayName(o);
  if (text) {
    const n = o.layout.name;
    const { css, px } = nameFont(o.layout, o.fonts, w);
    ctx.save();
    ctx.font = css;
    // shrink long names to fit the width
    const maxW = w * 0.94;
    const measured = ctx.measureText(text).width;
    if (measured > maxW) ctx.font = css.replace(`${px}px`, `${Math.floor((px * maxW) / measured)}px`);
    ctx.fillStyle = n.color;
    ctx.globalAlpha = o.name.trim() ? 1 : 0.6;
    ctx.textAlign = n.align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, n.x * w, n.y * h);
    ctx.restore();
  }

  if (o.guides) {
    ctx.save();
    ctx.setLineDash([Math.max(6, w / 120), Math.max(4, w / 180)]);
    ctx.lineWidth = Math.max(2, w / 400);
    ctx.strokeStyle = '#22c55e';
    slotPath(ctx, o.layout, w, h);
    ctx.stroke();
    const box = nameBox(ctx, o, w, h);
    ctx.strokeStyle = '#facc15';
    ctx.strokeRect(box.left - 6, box.top, box.width + 12, box.height);
    ctx.restore();
  }
}

/** Wait until the chosen font can be drawn on a canvas. */
export async function ensureFont(layout: DpLayout, fonts: Record<DpFont, string>) {
  if (typeof document === 'undefined' || !document.fonts) return;
  const { weight } = nameFont(layout, fonts, 1000);
  try {
    await document.fonts.load(`${weight} 40px ${fonts[layout.name.font]}`);
  } catch {
    /* falls back to the default font */
  }
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/jpeg', quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new DpError('Could not create the image', 0))), type, quality),
  );
}

export const dpLink = (slug: string) =>
  `${typeof window !== 'undefined' ? window.location.origin : 'https://easylandng.com'}/dp/${slug}`;
