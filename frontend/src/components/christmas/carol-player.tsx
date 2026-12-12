'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Music, VolumeX } from 'lucide-react';
import { isChristmasSeason } from '@/lib/season';
import { useFestiveSettings } from '@/lib/festive';
import { registerFestiveAudio, setFireworkSound } from './firework-sound';
import { CAROLS, midiToFreq, parseChords, parseMelody, type Carol } from './carols';

const PREF_KEY = 'xmas-carols';
const MASTER_VOLUME = 0.16;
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

/** A concert-hall reverb from a generated impulse response (no audio files). */
function makeHall(ctx: AudioContext, out: AudioNode, lite: boolean): AudioNode {
  // phones: a shorter hall is far cheaper to run and avoids audio dropouts
  const seconds = lite ? 1.6 : 2.6;
  const len = Math.floor(ctx.sampleRate * seconds);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // early reflections, then a smooth exponential tail
      const early = i < ctx.sampleRate * 0.08 && Math.random() < 0.004 ? 2 : 0;
      data[i] = ((Math.random() * 2 - 1) + early) * Math.pow(1 - t, 3.2);
    }
  }
  const input = ctx.createGain();
  const convolver = ctx.createConvolver();
  convolver.buffer = ir;
  const dry = ctx.createGain();
  dry.gain.value = 0.8;
  const wet = ctx.createGain();
  wet.gain.value = 0.55;
  input.connect(dry).connect(out);
  input.connect(convolver).connect(wet).connect(out);
  return input;
}

let noiseBuffer: AudioBuffer | null = null;
function getNoise(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

/**
 * Celesta / glockenspiel lead: struck-bar partials (slightly inharmonic, each
 * decaying at its own rate) plus a short mallet "tick" at the attack.
 */
function playCelesta(ctx: AudioContext, out: AudioNode, freq: number, start: number, length: number, velocity: number) {
  const ring = Math.min(2.6, Math.max(1.1, length + 0.9));
  const partials: [number, number, number][] = [
    // ratio, level, decay seconds
    [1, 0.55, ring],
    [2, 0.22, ring * 0.55],
    [3.01, 0.08, ring * 0.3],
    [4.16, 0.06, ring * 0.18],
    [0.5, 0.1, ring * 0.7], // body resonance
  ];
  for (const [ratio, level, decay] of partials) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * ratio;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(level * velocity, start + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    osc.connect(g).connect(out);
    osc.start(start);
    osc.stop(start + decay + 0.05);
  }
  // mallet tick
  const tick = ctx.createBufferSource();
  tick.buffer = getNoise(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = Math.min(9000, freq * 4);
  bp.Q.value = 1.2;
  const tg = ctx.createGain();
  tg.gain.setValueAtTime(0.12 * velocity, start);
  tg.gain.exponentialRampToValueAtTime(0.0001, start + 0.03);
  tick.connect(bp).connect(tg).connect(out);
  tick.start(start, Math.random() * 0.5, 0.04);
}

/** Warm string-ensemble / choir pad: detuned saws, soft filter, slow bow. */
function playPad(ctx: AudioContext, out: AudioNode, freq: number, start: number, length: number) {
  const attack = Math.min(0.35, length * 0.4);
  const release = 0.9;
  const end = start + length;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1400;
  filter.Q.value = 0.4;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(0.06, start + attack);
  env.gain.setValueAtTime(0.06, end);
  env.gain.linearRampToValueAtTime(0, end + release);
  filter.connect(env).connect(out);
  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 5.2;
  const vibDepth = ctx.createGain();
  vibDepth.gain.value = freq * 0.0035;
  vibrato.connect(vibDepth);
  vibrato.start(start);
  vibrato.stop(end + release + 0.05);
  for (const detune of [-9, 0, 8]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    osc.detune.value = detune;
    vibDepth.connect(osc.frequency);
    osc.connect(filter);
    osc.start(start);
    osc.stop(end + release + 0.05);
  }
}

/** Plucked upright-bass style note. */
function playBass(ctx: AudioContext, out: AudioNode, freq: number, start: number, length: number) {
  const decay = Math.min(1.6, length + 0.3);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(900, start);
  filter.frequency.exponentialRampToValueAtTime(220, start + 0.25);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(0.32, start + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, start + decay);
  filter.connect(env).connect(out);
  for (const [type, level] of [['triangle', 1], ['sine', 0.6]] as [OscillatorType, number][]) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = level;
    osc.connect(g).connect(filter);
    osc.start(start);
    osc.stop(start + decay + 0.05);
  }
}

/** A shake of sleigh bells: a cluster of bright metallic jingles. */
function playSleighBells(ctx: AudioContext, out: AudioNode, start: number, level: number) {
  for (let k = 0; k < 3; k++) {
    const t = start + k * 0.012 + Math.random() * 0.01;
    const src = ctx.createBufferSource();
    src.buffer = getNoise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 6500 + Math.random() * 3500;
    hp.Q.value = 6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    src.connect(hp).connect(g).connect(out);
    src.start(t, Math.random() * 0.7, 0.2);
  }
}

/** A note waiting to be built: audio nodes are created just ahead of time. */
interface NoteEvent { t: number; play: () => void }

/**
 * Plan a whole harmonised carol as timed events (cheap — no audio nodes yet);
 * returns its length in seconds. Events are built ~2 s before they sound, so
 * the page never stalls creating hundreds of nodes at once.
 */
function planCarol(ctx: AudioContext, out: AudioNode, carol: Carol, at: number, events: NoteEvent[]): number {
  const beat = 60 / carol.bpm;
  const human = () => (Math.random() - 0.5) * 0.012; // a player, not a sequencer

  // melody — celesta, an octave up, accented on the downbeat
  let t = at;
  let beatPos = 0;
  for (const { freq, beats } of parseMelody(carol.melody)) {
    const length = beats * beat;
    if (freq) {
      const downbeat = Math.abs(beatPos % carol.meter) < 0.01;
      const velocity = (downbeat ? 1 : 0.82) * (0.92 + Math.random() * 0.08);
      const when = t + human();
      events.push({ t: when, play: () => playCelesta(ctx, out, freq * 2, when, length, velocity) });
    }
    t += length;
    beatPos += beats;
  }
  const total = t - at;

  // harmony — pad chords in a close voicing around middle C, bass on the root
  let c = at;
  for (const { root, intervals, beats } of parseChords(carol.chords)) {
    const length = beats * beat;
    if (root !== null) {
      for (const iv of intervals) {
        let midi = root + iv;
        while (midi < 55) midi += 12; // keep the voicing between G3 and F#4
        while (midi > 66) midi -= 12;
        const when = c;
        events.push({ t: when, play: () => playPad(ctx, out, midiToFreq(midi), when, length) });
      }
      // bass: root, plus the fifth on the half-bar for longer chords
      const bassRoot = midiToFreq(root - 12);
      const half = Math.min(beats, carol.meter / 2 >= 2 ? carol.meter / 2 : beats);
      const b1 = c + human();
      events.push({ t: b1, play: () => playBass(ctx, out, bassRoot, b1, half * beat) });
      if (beats > half) {
        const b2 = c + half * beat + human();
        events.push({ t: b2, play: () => playBass(ctx, out, midiToFreq(root - 12 + 7), b2, (beats - half) * beat) });
      }
    }
    c += length;
  }

  // sleigh bells on every beat, a lighter shake on the off-beats
  if (carol.sleighBells) {
    for (let b = 0; b * beat < total - beat; b += 0.5) {
      const when = at + b * beat + human();
      const level = b % 1 === 0 ? 0.09 : 0.04;
      events.push({ t: when, play: () => playSleighBells(ctx, out, when, level) });
    }
  }
  // one time-ordered list: melody, chords, bass and bells all built on time
  events.sort((x, y) => x.t - y.t);
  return total;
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
  const { settings: fest } = useFestiveSettings();
  const carolsOn = fest.carolsEnabled && fest.carolsVolume > 0;
  const fireworksSoundOn = fest.fireworksEnabled && fest.fireworksSoundEnabled && fest.fireworksVolume > 0;
  const carolsOnRef = useRef(carolsOn);
  const volumeRef = useRef<GainNode | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<AudioNode | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const nextAtRef = useRef(0);
  const eventsRef = useRef<NoteEvent[]>([]);
  const queueRef = useRef<Carol[]>([]);
  const startedRef = useRef(false);

  // The button is the sound switch for carols and fireworks: hide it when an
  // admin has turned both off.
  const active = season && isPublicPath(pathname) && (carolsOn || fireworksSoundOn);

  // Apply admin changes live: carols volume / on-off, fireworks sound.
  useEffect(() => {
    carolsOnRef.current = carolsOn;
    const ctx = ctxRef.current;
    const vol = volumeRef.current;
    if (ctx && vol) vol.gain.setTargetAtTime(carolsOn ? (MASTER_VOLUME * fest.carolsVolume) / 100 : 0, ctx.currentTime, 0.08);
    if (!carolsOn) {
      // drop what's queued; the next carol starts fresh if they come back on
      eventsRef.current = [];
      nextAtRef.current = 0;
    }
  }, [carolsOn, fest.carolsVolume]);
  useEffect(() => {
    setFireworkSound(fireworksSoundOn, fest.fireworksVolume);
  }, [fireworksSoundOn, fest.fireworksVolume]);
  const carolVolumeRef = useRef(fest.carolsVolume);
  carolVolumeRef.current = fest.carolsVolume;

  useEffect(() => {
    try {
      if (localStorage.getItem(PREF_KEY) === 'off') setEnabled(false);
    } catch { /* storage blocked */ }
  }, []);

  /** Queue the next carol on the audio clock (which stops while suspended). */
  const playNext = useCallback(() => {
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (!ctx || !master) return;
    if (queueRef.current.length === 0) queueRef.current = shuffled(CAROLS);
    const carol = queueRef.current.shift()!;
    setTitle(carol.title);
    const at = Math.max(ctx.currentTime + 0.1, nextAtRef.current);
    const events: NoteEvent[] = [];
    const length = planCarol(ctx, master, carol, at, events);
    eventsRef.current.push(...events);
    nextAtRef.current = at + length + GAP_BETWEEN_SONGS_S;
  }, []);

  const start = useCallback(async () => {
    if (!ctxRef.current) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      // Phones and low-core devices get a lighter mix so the audio thread keeps up.
      const lite = window.matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 4) <= 4;
      // 'playback' = larger audio buffers: no crackle from dropouts on phones
      // (timing is scheduled ahead anyway, so the extra latency doesn't matter)
      let ctx: AudioContext;
      try { ctx = new Ctx({ latencyHint: 'playback' }); } catch { ctx = new Ctx(); }
      // One final limiter for everything (carols + fireworks) so the sum never clips.
      const final = ctx.createDynamicsCompressor();
      final.threshold.value = -6;
      final.knee.value = 4;
      final.ratio.value = 20;
      final.attack.value = 0.003;
      final.release.value = 0.2;
      final.connect(ctx.destination);
      // gentle compression keeps the mix even and quiet in the background
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 3;
      const master = ctx.createGain();
      master.gain.value = carolsOnRef.current ? (MASTER_VOLUME * carolVolumeRef.current) / 100 : 0;
      comp.connect(master).connect(final);
      volumeRef.current = master;
      ctxRef.current = ctx;
      masterRef.current = makeHall(ctx, comp, lite);
      // fireworks share this context, so the same switch controls their sound
      registerFestiveAudio(ctx, final, lite);
    }
    await ctxRef.current.resume().catch(() => {});
    if (!startedRef.current) {
      startedRef.current = true;
      // the first carol starts 0.5 s out so its opening notes are built in time
      nextAtRef.current = ctxRef.current.currentTime + 0.5;
      const tick = () => {
        const ctx = ctxRef.current;
        if (!ctx || ctx.state !== 'running') return;
        if (!carolsOnRef.current) return; // admin turned carols off
        if (ctx.currentTime >= nextAtRef.current - 1.5) playNext();
        // build the notes due in the next 2 s
        const due = ctx.currentTime + 2;
        const queue = eventsRef.current;
        let i = 0;
        while (i < queue.length && queue[i].t <= due) queue[i++].play();
        if (i) queue.splice(0, i);
      };
      tick();
      timerRef.current = setInterval(tick, 250);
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
    if (timerRef.current) clearInterval(timerRef.current);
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
      aria-label={playing ? 'Mute carols and fireworks' : 'Play carols and fireworks sound'}
      title={playing && title ? `Now playing: ${title} — click to mute carols and fireworks` : 'Play carols and fireworks sound'}
      className="fixed bottom-24 left-4 z-40 flex h-11 items-center gap-2 rounded-full bg-[#b91c1c] px-3.5 text-sm font-semibold text-white shadow-lg ring-2 ring-white/70 transition hover:bg-[#991b1b] md:bottom-6 md:left-6"
    >
      {playing ? <Music className="h-4 w-4 animate-pulse" /> : <VolumeX className="h-4 w-4" />}
      <span className="hidden sm:inline">{carolsOn ? (playing ? 'Carols on' : 'Carols off') : (playing ? 'Sound on' : 'Sound off')}</span>
    </button>
  );
}
