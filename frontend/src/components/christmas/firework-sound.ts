/**
 * Synthesised firework sounds (no audio files): launch whoosh / whistle,
 * burst boom with a sharp crack and an outdoor echo, and glitter crackle.
 *
 * Sound shares the carol player's audio context, so it follows the same
 * "Carols on/off" switch: the player registers its context here once the
 * visitor has turned sound on (browsers block audio before an interaction).
 * When the context isn't running (muted, background tab) nothing is scheduled,
 * so no backlog of bangs plays when sound comes back.
 */

interface Bus {
  ctx: AudioContext;
  out: AudioNode;   // dry bus → limiter → speakers
  echo: AudioNode;  // send into the slap-back echo
  noise: AudioBuffer;
  crackles: AudioBuffer[];
  lite: boolean;    // phones: fewer, simpler voices
}

/** End times of sounding bursts/whistles, to cap how many play at once. */
const voices: number[] = [];
function takeVoice(b: Bus, until: number): boolean {
  const now = b.ctx.currentTime;
  for (let i = voices.length - 1; i >= 0; i--) if (voices[i] <= now) voices.splice(i, 1);
  if (voices.length >= (b.lite ? 4 : 10)) return false;
  voices.push(until);
  return true;
}

let bus: Bus | null = null;
let levelNode: GainNode | null = null;

const BASE_LEVEL = 0.14; // well under the carols (master 0.16): fireworks are the backdrop
/** Admin setting (Dashboard → Christmas): on/off and % of the default level. */
let soundOn = true;
let volumePct = 100;

export function setFireworkSound(enabled: boolean, volume: number) {
  soundOn = enabled && volume > 0;
  volumePct = Math.max(0, Math.min(150, volume));
  if (levelNode && bus) levelNode.gain.setTargetAtTime(soundOn ? (BASE_LEVEL * volumePct) / 100 : 0, bus.ctx.currentTime, 0.05);
}

/** Called by the carol player when its audio context is created. */
export function registerFestiveAudio(ctx: AudioContext, destination: AudioNode, lite: boolean) {
  if (bus?.ctx === ctx) return;
  const level = ctx.createGain();
  level.gain.value = soundOn ? (BASE_LEVEL * volumePct) / 100 : 0;
  levelNode = level;
  level.connect(destination); // the shared final limiter

  // Outdoor slap-back: the bang bouncing off buildings, duller each time.
  const echoIn = ctx.createGain();
  echoIn.gain.value = 0.32;
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.34;
  const fb = ctx.createGain();
  fb.gain.value = 0.3;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 900;
  echoIn.connect(delay).connect(tone).connect(fb).connect(delay);
  tone.connect(level);

  bus = { ctx, out: level, echo: echoIn, noise: makeNoise(ctx), crackles: [0, 1, 2].map(() => makeCrackle(ctx)), lite };
}

function makeNoise(ctx: AudioContext): AudioBuffer {
  const len = Math.round(ctx.sampleRate * 2);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

/** ~2 s of pops: dense at first, thinning out like burning glitter. */
function makeCrackle(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.round(sr * 2);
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const pops = 140 + Math.floor(Math.random() * 60);
  for (let p = 0; p < pops; p++) {
    const at = Math.floor(Math.pow(Math.random(), 1.6) * (len - 400));
    const n = 25 + Math.floor(Math.random() * 160);   // 0.5–4 ms per pop
    const amp = 0.25 + Math.random() * 0.75;
    for (let i = 0; i < n; i++) d[at + i] += (Math.random() * 2 - 1) * amp * Math.exp(-i / (n * 0.25));
  }
  return buf;
}

function ready(): Bus | null {
  return soundOn && bus && bus.ctx.state === 'running' ? bus : null;
}

/** Stereo position from the shell's x (0 = left edge, 1 = right edge). */
function panned(b: Bus, pan: number): AudioNode {
  const node = b.ctx.createStereoPanner ? b.ctx.createStereoPanner() : null;
  if (!node) return b.out;
  node.pan.value = Math.max(-0.8, Math.min(0.8, pan * 2 - 1));
  node.connect(b.out);
  return node;
}

function noiseSource(b: Bus, offset = Math.random()) {
  const src = b.ctx.createBufferSource();
  src.buffer = b.noise;
  src.loop = true;
  src.loopStart = 0;
  src.loopEnd = b.noise.duration;
  return { src, offset: offset * 1.5 };
}

/** Rocket lift-off: a soft whoosh plus, on most rockets, a long rising whistle. */
export function playLaunch(pan: number, flightS: number) {
  const b = ready();
  if (!b) return;
  const { ctx } = b;
  const t = ctx.currentTime + 0.02;
  const dest = panned(b, pan);
  const dur = Math.min(1.8, Math.max(0.7, flightS));

  const { src, offset } = noiseSource(b);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(320, t);
  bp.frequency.exponentialRampToValueAtTime(2200, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp).connect(g).connect(dest);
  src.start(t, offset);
  src.stop(t + dur + 0.05);

  if (Math.random() < (b.lite ? 0.5 : 0.8) && takeVoice(b, t + dur)) {
    // "pheeeew": a breathy tone gliding up, each rocket a slightly different pitch
    const f0 = 1100 + Math.random() * 500;
    const f1 = f0 * (2.1 + Math.random() * 0.5);
    const end = t + dur;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, end - 0.05);
    const harm = ctx.createOscillator(); // a little edge
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(f0 * 2, t);
    harm.frequency.exponentialRampToValueAtTime(f1 * 2, end - 0.05);
    const vib = ctx.createOscillator();
    vib.frequency.value = 18 + Math.random() * 10;
    const vibAmt = ctx.createGain();
    vibAmt.gain.value = f0 * 0.025;
    vib.connect(vibAmt);
    vibAmt.connect(osc.frequency);
    vibAmt.connect(harm.frequency);
    // breath: noise through a narrow band that tracks the whistle's pitch
    const air = noiseSource(b);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 18;
    band.frequency.setValueAtTime(f0, t);
    band.frequency.exponentialRampToValueAtTime(f1, end - 0.05);
    const ag = ctx.createGain();
    ag.gain.value = 1.4;
    const hg = ctx.createGain();
    hg.gain.value = 0.18;
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.0001, t);
    wg.gain.exponentialRampToValueAtTime(0.075, t + 0.12);
    wg.gain.setValueAtTime(0.075, end - 0.18);
    wg.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(wg);
    wg.connect(dest);
    const parts = [osc, vib];
    if (!b.lite) {
      // desktop: add the edge and the breath (phones: plain whistle, much cheaper)
      harm.connect(hg).connect(wg);
      air.src.connect(band).connect(ag).connect(wg);
      parts.push(harm);
      air.src.start(t, air.offset);
      air.src.stop(end + 0.05);
    }
    for (const o of parts) { o.start(t); o.stop(end + 0.05); }
  }
}

/**
 * Shell burst: a sharp, close BANG (bright crack + punchy mid body + short
 * thump, then an echo), followed on most shells by sizzling crackle.
 * `size` ≈ 0.5–1.3; `crackle` = a crackle shell (louder, longer glitter).
 */
export function playBurst(pan: number, size: number, crackle: boolean) {
  const b = ready();
  if (!b) return;
  const { ctx } = b;
  const t = ctx.currentTime + 0.03 + Math.random() * 0.04; // close by: almost no delay
  const dest = panned(b, pan);
  const loud = Math.min(1.2, Math.max(0.5, size));
  if (!takeVoice(b, t + 0.8)) return; // too many at once: skip this one's sound

  // 1. the crack: a very fast, bright, wide-band snap
  const crack = noiseSource(b);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 700;
  const cg = ctx.createGain();
  cg.gain.setValueAtTime(0.0001, t);
  cg.gain.exponentialRampToValueAtTime(1.0 * loud, t + 0.0015);
  cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  crack.src.connect(hp).connect(cg);
  cg.connect(dest);
  if (!b.lite) cg.connect(b.echo);
  crack.src.start(t, crack.offset);
  crack.src.stop(t + 0.1);

  // 2. the bang body: punchy mid-range noise, short
  const body = noiseSource(b);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(3500, t);
  lp.frequency.exponentialRampToValueAtTime(250, t + 0.35);
  const bg = ctx.createGain();
  bg.gain.setValueAtTime(0.0001, t);
  bg.gain.exponentialRampToValueAtTime(0.75 * loud, t + 0.003);
  bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.45 + 0.25 * loud);
  body.src.connect(lp).connect(bg);
  bg.connect(dest);
  if (!b.lite) bg.connect(b.echo);
  body.src.start(t, body.offset);
  body.src.stop(t + 0.8);

  // 3. a short low punch under it
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(130 / Math.sqrt(loud), t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.18);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(0.7 * loud, t + 0.004);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  osc.connect(og).connect(dest);
  osc.start(t);
  osc.stop(t + 0.35);

  // 4. sizzling crackle as the stars burn out — on most shells
  if (crackle || Math.random() < (b.lite ? 0.45 : 0.75)) {
    const layers = crackle && !b.lite ? 2 : 1;
    for (let k = 0; k < layers; k++) {
      const cs = ctx.createBufferSource();
      cs.buffer = b.crackles[Math.floor(Math.random() * b.crackles.length)];
      cs.playbackRate.value = 0.8 + Math.random() * 0.4;
      const chp = ctx.createBiquadFilter();
      chp.type = 'highpass';
      chp.frequency.value = 1000;
      const cl = ctx.createGain();
      cl.gain.value = crackle ? 0.55 : 0.3;
      cs.connect(chp).connect(cl).connect(dest);
      cs.start(t + (crackle ? 0.7 : 0.45) + k * 0.25 + Math.random() * 0.2);
    }
  }
}
