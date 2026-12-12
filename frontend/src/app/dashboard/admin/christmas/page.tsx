'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Music, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/dashboard/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { api, apiUrl } from '@/lib/api';
import { broadcastFestive, DEFAULT_FESTIVE, type FestiveSettings } from '@/lib/festive';
import { isChristmasSeason } from '@/lib/season';

const unwrap = <T,>(res: any): T => (res && typeof res === 'object' && 'data' in res ? res.data : res);

function VolumeRow({ id, value, disabled, onChange }: { id: string; value: number; disabled?: boolean; onChange: (v: number) => void }) {
  return (
    <div className={disabled ? 'pointer-events-none opacity-50' : undefined}>
      <div className="mb-2 flex items-center justify-between">
        <Label htmlFor={id} className="flex items-center gap-2"><Volume2 className="h-4 w-4" /> Volume</Label>
        <span className="text-sm font-semibold tabular-nums">{value}%</span>
      </div>
      <Slider id={id} min={0} max={150} step={5} value={[value]} onValueChange={([v]) => onChange(v)} disabled={disabled} />
      <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
        <span>Silent</span><span>100% = normal</span><span>150%</span>
      </div>
    </div>
  );
}

function SwitchRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <Label htmlFor={id} className="text-sm font-medium">{label}</Label>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

export default function ChristmasAdminPage() {
  const [saved, setSaved] = useState<FestiveSettings | null>(null);
  const [form, setForm] = useState<FestiveSettings>(DEFAULT_FESTIVE);
  const [saving, setSaving] = useState(false);
  const season = isChristmasSeason();

  useEffect(() => {
    fetch(apiUrl('/settings/festive'), { cache: 'no-store' })
      .then((r) => r.json())
      .then((raw) => {
        const s = { ...DEFAULT_FESTIVE, ...unwrap<FestiveSettings>(raw) };
        setSaved(s);
        setForm(s);
      })
      .catch(() => { setSaved(DEFAULT_FESTIVE); toast.error('Could not load the Christmas settings'); });
  }, []);

  const patch = (p: Partial<FestiveSettings>) => setForm((f) => ({ ...f, ...p }));
  const dirty = saved !== null && JSON.stringify(saved) !== JSON.stringify(form);

  const save = async () => {
    setSaving(true);
    try {
      const s = { ...DEFAULT_FESTIVE, ...unwrap<FestiveSettings>(await api.put('/settings/festive', form)) };
      setSaved(s);
      setForm(s);
      broadcastFestive(s); // other tabs in this browser update at once
      toast.success('Saved — visitors get the change within a minute');
    } catch (e: any) {
      toast.error(e?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  if (!saved) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader title="Christmas" description="Carols and fireworks on the public website" />
        <Button variant="outline" asChild><Link href="/" target="_blank"><ExternalLink className="mr-2 h-4 w-4" /> Open home page</Link></Button>
      </div>

      <p className="rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        {season
          ? 'The festive season is on (1 December – 6 January). '
          : 'It is outside the festive season (1 December – 6 January), so nothing plays right now; these settings apply when it starts. '}
        Visitors can still mute everything with the red button on the site. Open the home page in another tab to hear changes as you save them.
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Music className="h-5 w-5 text-red-600" /> Carols</CardTitle>
            <CardDescription>Background Christmas music on every public page</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <SwitchRow id="carols-on" label="Play carols" hint="Starts after the visitor's first tap or click"
              checked={form.carolsEnabled} onChange={(v) => patch({ carolsEnabled: v })} />
            <VolumeRow id="carols-vol" value={form.carolsVolume} disabled={!form.carolsEnabled}
              onChange={(v) => patch({ carolsVolume: v })} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-amber-500" /> Fireworks</CardTitle>
            <CardDescription>Over the photo at the top of the home page</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <SwitchRow id="fw-on" label="Show fireworks" hint="Turning this off also stops their sound"
              checked={form.fireworksEnabled} onChange={(v) => patch({ fireworksEnabled: v })} />
            <SwitchRow id="fw-sound" label="Fireworks sound" hint="Whistles, bangs and crackle"
              checked={form.fireworksSoundEnabled} onChange={(v) => patch({ fireworksSoundEnabled: v })} />
            <VolumeRow id="fw-vol" value={form.fireworksVolume} disabled={!form.fireworksEnabled || !form.fireworksSoundEnabled}
              onChange={(v) => patch({ fireworksVolume: v })} />
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={!dirty || saving}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save changes
        </Button>
        <Button variant="outline" onClick={() => setForm(saved)} disabled={!dirty || saving}>Discard</Button>
        <Button variant="ghost" onClick={() => setForm(DEFAULT_FESTIVE)} disabled={saving}>
          <RotateCcw className="mr-2 h-4 w-4" /> Reset to defaults
        </Button>
      </div>
    </div>
  );
}
