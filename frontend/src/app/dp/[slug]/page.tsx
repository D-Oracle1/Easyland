import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { DpMaker } from '@/components/dp/dp-maker';

interface Props { params: Promise<{ slug: string }> }

/** Banner details for link previews (WhatsApp/Facebook); not counted as a view. */
async function fetchBanner(slug: string): Promise<{ title: string; description?: string | null; imageUrl: string } | null> {
  const api = (process.env.NEXT_PUBLIC_API_URL || '').trim();
  if (!api) return null;
  try {
    const host = (await headers()).get('host');
    const res = await fetch(`${api}/api/v1/dp/banners/${encodeURIComponent(slug)}?track=0`, {
      headers: host ? { Origin: `https://${host}` } : {},
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const raw = await res.json();
    return raw?.data ?? raw;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const banner = await fetchBanner(slug);
  if (!banner) return { title: 'DP Maker' };
  const description = banner.description || `Add your photo and name to "${banner.title}" and share your DP.`;
  return {
    title: `${banner.title} — make your DP`,
    description,
    openGraph: { title: `${banner.title} — make your DP`, description, images: [{ url: banner.imageUrl }] },
    twitter: { card: 'summary_large_image', title: banner.title, description, images: [banner.imageUrl] },
  };
}

export default async function DpBannerPage({ params }: Props) {
  const { slug } = await params;
  return <DpMaker slug={slug} />;
}
