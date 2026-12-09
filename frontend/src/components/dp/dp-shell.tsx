'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { LogIn, LogOut, Plus, Sparkles, LayoutGrid, Loader2 } from 'lucide-react';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import { PageHero } from '@/components/layout/page-hero';
import { cn } from '@/lib/utils';
import { dpFetch, type DpCreator } from '@/lib/dp';

interface DpSession {
  creator: DpCreator | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setCreator: (c: DpCreator | null) => void;
  logout: () => Promise<void>;
}

const DpSessionContext = createContext<DpSession | null>(null);

export function useDpSession() {
  const ctx = useContext(DpSessionContext);
  if (!ctx) throw new Error('useDpSession must be used inside DpProvider');
  return ctx;
}

export function DpProvider({ children }: { children: ReactNode }) {
  const [creator, setCreator] = useState<DpCreator | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try {
      setCreator(await dpFetch<DpCreator>('/auth/me'));
    } catch {
      setCreator(null);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const logout = useCallback(async () => {
    await dpFetch('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setCreator(null);
  }, []);
  return (
    <DpSessionContext.Provider value={{ creator, loading, refresh, setCreator, logout }}>
      {children}
    </DpSessionContext.Provider>
  );
}

/** Redirect to /dp/login (and back) when no creator is logged in. */
export function useRequireCreator() {
  const { creator, loading } = useDpSession();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!loading && !creator) router.replace(`/dp/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, creator, router, pathname]);
  return { creator, ready: !loading && !!creator };
}

export function DpSubnav() {
  const { creator, loading, logout } = useDpSession();
  const pathname = usePathname();
  const router = useRouter();
  const link = (href: string, label: string, Icon: typeof Plus) => (
    <Link
      href={href}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition',
        pathname === href ? 'bg-primary text-white' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10',
      )}
    >
      <Icon className="h-4 w-4" /> {label}
    </Link>
  );
  return (
    <div className="border-b border-slate-200 bg-white dark:border-white/10 dark:bg-primary-950">
      <div className="container mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2">
        <span className="mr-2 hidden items-center gap-1.5 text-sm font-extrabold text-primary sm:inline-flex">
          <Sparkles className="h-4 w-4" /> DP Maker
        </span>
        {link('/dp', 'Discover', LayoutGrid)}
        {link('/dp/new', 'Create banner', Plus)}
        {creator && link('/dp/my', 'My banners', LayoutGrid)}
        <div className="ml-auto flex items-center gap-2">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
          ) : creator ? (
            <>
              <span className="hidden text-sm text-slate-500 md:inline">Hi, {creator.name.split(' ')[0]}</span>
              <button
                type="button"
                onClick={async () => { await logout(); router.push('/dp'); }}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <LogOut className="h-4 w-4" /> Log out
              </button>
            </>
          ) : (
            link('/dp/login', 'Log in', LogIn)
          )}
        </div>
      </div>
    </div>
  );
}

/** Page frame for every /dp page: site navbar, green hero, DP sub-nav, footer. */
export function DpShell({
  children, title, subtitle, eyebrow = 'DP Maker', heroExtra,
}: { children: ReactNode; title: ReactNode; subtitle?: ReactNode; eyebrow?: ReactNode; heroExtra?: ReactNode }) {
  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-primary-950">
      <PublicNavbar currentPage="/dp" />
      <MobileBottomNav />
      <PageHero eyebrow={eyebrow} title={title} subtitle={subtitle} className="pb-10 pt-28 md:pb-12 md:pt-32">
        {heroExtra}
      </PageHero>
      <DpSubnav />
      <main className="container mx-auto max-w-6xl px-4 pb-24 pt-8">{children}</main>
      <PublicFooter />
    </div>
  );
}
