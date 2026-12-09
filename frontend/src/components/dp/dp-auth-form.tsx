'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { DpShell, useDpSession } from './dp-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dpFetch, type DpCreator } from '@/lib/dp';

type Mode = 'login' | 'signup' | 'forgot' | 'reset';

const COPY: Record<Mode, { title: string; subtitle: string; button: string }> = {
  login: { title: 'Log in', subtitle: 'Manage your DP banners and see how many people made their DP.', button: 'Log in' },
  signup: { title: 'Create your free account', subtitle: 'Design a DP banner for your event and share one link.', button: 'Create account' },
  forgot: { title: 'Forgot password', subtitle: "Enter your email and we'll send you a reset link.", button: 'Send reset link' },
  reset: { title: 'Choose a new password', subtitle: 'Enter a new password for your DP Maker account.', button: 'Update password' },
};

/** Only allow redirects back into /dp (never to another site). */
const safeNext = (v: string | null) => (v && /^\/dp(\/|$)/.test(v) && !v.startsWith('//') ? v : '/dp/my');

export function DpAuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const { creator, setCreator } = useDpSession();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const next = safeNext(params.get('next'));

  useEffect(() => {
    if (creator && (mode === 'login' || mode === 'signup')) router.replace(next);
  }, [creator, mode, next, router]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login' || mode === 'signup') {
        const body = mode === 'login'
          ? { email: form.email, password: form.password }
          : { name: form.name, email: form.email, phone: form.phone || undefined, password: form.password };
        const c = await dpFetch<DpCreator>(`/auth/${mode}`, { method: 'POST', json: body });
        setCreator(c);
        toast.success(mode === 'login' ? `Welcome back, ${c.name.split(' ')[0]}` : 'Account created');
        router.replace(next);
      } else if (mode === 'forgot') {
        await dpFetch('/auth/forgot-password', { method: 'POST', json: { email: form.email } });
        setSent(true);
      } else {
        await dpFetch('/auth/reset-password', { method: 'POST', json: { token: params.get('token') || '', password: form.password } });
        toast.success('Password updated — log in with your new password');
        router.replace('/dp/login');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const c = COPY[mode];
  return (
    <DpShell title={c.title} subtitle={c.subtitle}>
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
        {sent ? (
          <p className="text-sm text-slate-700 dark:text-slate-300">
            If an account exists for <b>{form.email}</b>, a reset link is on its way. It expires in 1 hour.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <Label htmlFor="n" className="mb-1.5 block">Your name or organisation</Label>
                <Input id="n" required maxLength={80} value={form.name} onChange={set('name')} autoComplete="name" />
              </div>
            )}
            {mode !== 'reset' && (
              <div>
                <Label htmlFor="e" className="mb-1.5 block">Email</Label>
                <Input id="e" type="email" required value={form.email} onChange={set('email')} autoComplete="email" />
              </div>
            )}
            {mode === 'signup' && (
              <div>
                <Label htmlFor="p" className="mb-1.5 block">Phone (optional)</Label>
                <Input id="p" type="tel" maxLength={30} value={form.phone} onChange={set('phone')} autoComplete="tel" />
              </div>
            )}
            {mode !== 'forgot' && (
              <div>
                <Label htmlFor="pw" className="mb-1.5 block">{mode === 'reset' ? 'New password' : 'Password'}</Label>
                <Input
                  id="pw" type="password" required minLength={mode === 'login' ? 1 : 8} value={form.password} onChange={set('password')}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
                {mode !== 'login' && <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>}
              </div>
            )}
            <Button type="submit" className="w-full rounded-full" size="lg" disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {c.button}
            </Button>
          </form>
        )}
        <div className="mt-5 space-y-1.5 text-center text-sm text-slate-600 dark:text-slate-400">
          {mode === 'login' && (
            <>
              <p>New here? <Link className="font-semibold text-primary" href={`/dp/signup?next=${encodeURIComponent(next)}`}>Create an account</Link></p>
              <p><Link className="text-slate-500 underline" href="/dp/forgot-password">Forgot password?</Link></p>
            </>
          )}
          {mode === 'signup' && (
            <p>Already have an account? <Link className="font-semibold text-primary" href={`/dp/login?next=${encodeURIComponent(next)}`}>Log in</Link></p>
          )}
          {(mode === 'forgot' || mode === 'reset') && <p><Link className="font-semibold text-primary" href="/dp/login">Back to log in</Link></p>}
        </div>
      </div>
    </DpShell>
  );
}
