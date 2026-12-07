'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Music, VolumeX } from 'lucide-react';
import { isChristmasSeason } from '@/lib/season';
import { CAROLS, parseMelody, type Carol } from './carols';

const PREF_KEY = 'xmas-carols';
const MASTER_VOLUME = 0.07;
const GAP_BETWEEN_SONGS_S = 3;

/** Public pages only — staff working in the dashboard don't get music. */
const isPublicPath = (path: string) => !path.startsWith('/dashboard') && !path.startsWith('/auth');

function shuffled<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A soft echo so the chimes sound less dry. */
function makeEcho(ctx: AudioContext, out: AudioNode): AudioNode {
  const input = ctx.createGain();
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.28;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.28;
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  input.connect(out);
  input.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(wet);
  wet.connect(out);
  return input;
}

/** A music-box / bell-like tone: sine + quiet octave + triangle body. */
function playNote(ctx: AudioContext, out: AudioNode, freq: number, start: number, length: number) {
  const env = ctx.createGain();
  const end = start + Math.max(length, 0.25) + 0.6;
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(1, start + 0.015);
  env.gain.exponentialRampToValueAtTime(0.35, start + 0.25);
  env.gain.exponentialRampToValueAtTime(0.0001, end);
  env.connect(out);

  const partials: [OscillatorType, number, number][] = [
    ['sine', 1, 0.6],
    ['triangle', 1, 0.25],
    ['sine', 2, 0.12],
    ['sine', 0.5, 0.18], // soft lower octave for warmth
  ];
  for (const [type, ratio, level] of partials) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq * ratio;
    const g = ctx.createGain();
    g.gain.value = level;
    osc.connect(g);
    g.connect(env);
    osc.start(start);
    osc.stop(end + 0.05);
  }
}

/** Schedule a whole carol; returns its length in seconds. */
function scheduleCarol(ctx: AudioContext, out: AudioNode, carol: Carol, at: number): number {
  const beat = 60 / carol.bpm;
  let t = at;
  for (const { freq, beats } of parseMelody(carol.melody)) {
    const length = beats * beat;
    if (freq) playNote(ctx, out, freq, t, length * 0.9);
    t += length;
  }
  return t - at;
}

/**
 * Ambient Christmas carols during the festive season. Browsers block sound
 * until the visitor interacts, so music starts on the first click/tap/key,
 * unless the visitor has muted it (remembered). Pauses when the tab is hidden.
 */
export function CarolPlayer() {
  const pathname = usePathname() || '/';
  const [season] = useState(() => isChristmasSeason());
  const [enabled, setEnabled] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [title, setTitle] = useState('');

  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<AudioNode | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueRef = useRef<Carol[]>([]);
  const startedRef = useRef(false);

  const active = season && isPublicPath(pathname);

  useEffect(() => {
    try {
      if (localStorage.getItem(PREF_KEY) === 'off') setEnabled(false);
    } catch { /* storage blocked */ }
  }, []);

  const playNext = useCallback(() => {
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (!ctx || !master) return;
    if (queueRef.current.length === 0) queueRef.current = shuffled(CAROLS);
    const carol = queueRef.current.shift()!;
    setTitle(carol.title);
    const length = scheduleCarol(ctx, master, carol, ctx.currentTime + 0.1);
    timerRef.current = setTimeout(playNext, (length + GAP_BETWEEN_SONGS_S) * 1000);
  }, []);

  const start = useCallback(async () => {
    if (!ctxRef.current) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      const ctx: AudioContext = new Ctx();
      const master = ctx.createGain();
      master.gain.value = MASTER_VOLUME;
      master.connect(ctx.destination);
      ctxRef.current = ctx;
      masterRef.current = makeEcho(ctx, master);
    }
    await ctxRef.current.resume().catch(() => {});
    if (!startedRef.current) {
      startedRef.current = true;
      playNext();
    }
    setPlaying(true);
  }, [playNext]);

  const pause = useCallback(() => {
    ctxRef.current?.suspend().catch(() => {});
    setPlaying(false);
  }, []);

  // Start on the visitor's first interaction (autoplay rules).
  useEffect(() => {
    if (!active || !enabled || playing) return;
    const onFirst = () => { void start(); };
    const opts = { once: true, capture: true } as const;
    window.addEventListener('pointerdown', onFirst, opts);
    window.addEventListener('keydown', onFirst, opts);
    return () => {
      window.removeEventListener('pointerdown', onFirst, opts);
      window.removeEventListener('keydown', onFirst, opts);
    };
  }, [active, enabled, playing, start]);

  // Leaving the public site (e.g. into the dashboard) stops the music.
  useEffect(() => {
    if (!active && playing) pause();
  }, [active, playing, pause]);

  // Pause in background tabs; resume when visible again.
  useEffect(() => {
    const onVisibility = () => {
      const ctx = ctxRef.current;
      if (!ctx || !playing) return;
      if (document.hidden) ctx.suspend().catch(() => {});
      else ctx.resume().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [playing]);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    ctxRef.current?.close().catch(() => {});
  }, []);

  if (!active) return null;

  const toggle = () => {
    if (playing) {
      pause();
      setEnabled(false);
      try { localStorage.setItem(PREF_KEY, 'off'); } catch { /* ignore */ }
    } else {
      setEnabled(true);
      try { localStorage.removeItem(PREF_KEY); } catch { /* ignore */ }
      void start();
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={playing ? 'Mute Christmas carols' : 'Play Christmas carols'}
      title={playing && title ? `Now playing: ${title} — click to mute` : 'Play Christmas carols'}
      className="fixed bottom-24 left-4 z-40 flex h-11 items-center gap-2 rounded-full bg-[#b91c1c] px-3.5 text-sm font-semibold text-white shadow-lg ring-2 ring-white/70 transition hover:bg-[#991b1b] md:bottom-6 md:left-6"
    >
      {playing ? <Music className="h-4 w-4 animate-pulse" /> : <VolumeX className="h-4 w-4" />}
      <span className="hidden sm:inline">{playing ? 'Carols on' : 'Carols off'}</span>
    </button>
  );
}
