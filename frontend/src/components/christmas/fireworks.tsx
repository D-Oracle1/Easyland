'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { playBurst, playLaunch } from './firework-sound';

/** Firework colours as RGB, matched to real pyrotechnic salts. */
const PALETTE: [number, number, number][] = [
  [255, 60, 60],   // strontium red
  [255, 190, 60],  // sodium gold
  [80, 255, 120],  // barium green
  [70, 160, 255],  // copper blue
  [200, 100, 255], // purple
  [255, 255, 255], // magnesium white
  [255, 120, 30],  // orange
  [255, 80, 200],  // pink
];
const GOLD: [number, number, number] = [255, 200, 90];

type Shape = 'peony' | 'chrysanthemum' | 'willow' | 'ring' | 'palm' | 'crackle';
const SHAPES: Shape[] = ['peony', 'peony', 'chrysanthemum', 'chrysanthemum', 'willow', 'ring', 'palm', 'crackle'];

interface Rocket {
  x: number; y: number; vx: number; vy: number;
  targetY: number; shape: Shape; color: [number, number, number]; color2: [number, number, number];
}
interface Spark {
  x: number; y: number; px: number; py: number; vx: number; vy: number;
  life: number; decay: number; drag: number; gravity: number;
  color: [number, number, number]; width: number;
  /** leaves a trail of tiny embers behind it */
  trail: boolean;
  /** twinkles and pops into glitter as it dies */
  crackle: boolean;
  twinkle: boolean;
}
interface Flash { x: number; y: number; r: number; life: number; color: [number, number, number] }

/**
 * Canvas fireworks that fill their (positioned) parent: rockets with sparkling
 * tails, several real shell types (peony, chrysanthemum, willow, ring, palm,
 * crackle), sparks that burn white-hot then cool to embers, and a light flash
 * on every burst. Click-through, paused when off-screen or in a background
 * tab, and off for reduced-motion users. Shells burst on the right so the
 * headline stays readable.
 */
export function Fireworks({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let scale = 1; // shell size relative to the panel
    const resize = () => {
      // 1x pixels: soft glowing sparks don't need retina sharpness, and it
      // cuts the per-frame blending work by up to 4x on high-DPI screens
      const dpr = 1;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scale = Math.max(0.55, Math.min(1.25, Math.min(width, height * 1.4) / 700));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const rockets: Rocket[] = [];
    const sparks: Spark[] = [];
    const flashes: Flash[] = [];
    // Spark budget scales with the device; lowered further if frames run slow.
    const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || width < 640;
    let quality = lowEnd ? 0.55 : 0.8;
    const MAX_SPARKS = lowEnd ? 700 : 1200;
    const n = (count: number) => Math.max(12, Math.round(count * quality));
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
    const rgba = ([r, g, b]: [number, number, number], a: number) => `rgba(${r},${g},${b},${a})`;
    /** Mix toward white (hot) or toward ember orange (cooling) by life. */
    const burnColor = (c: [number, number, number], life: number): [number, number, number] => {
      if (life > 0.82) {
        const t = (life - 0.82) / 0.18; // 1 = just born, white-hot
        return [c[0] + (255 - c[0]) * t, c[1] + (255 - c[1]) * t, c[2] + (255 - c[2]) * t];
      }
      if (life < 0.25) {
        const t = 1 - life / 0.25; // cooling to a dull orange ember
        return [c[0] + (255 - c[0]) * t * 0.6, c[1] + (110 - c[1]) * t * 0.6, c[2] + (30 - c[2]) * t * 0.6];
      }
      return c;
    };

    const addSpark = (s: Omit<Spark, 'px' | 'py'>) => {
      if (sparks.length >= MAX_SPARKS) return;
      sparks.push({ ...s, px: s.x, py: s.y });
    };

    const launch = () => {
      const x = width * rand(0.34, 0.96);
      const targetY = height * rand(0.1, 0.42);
      // speed needed to reach the burst height under gravity, plus a little
      const gravity = 0.07;
      const vy = -Math.sqrt(2 * gravity * (height - targetY)) * rand(1.0, 1.08);
      const color = pick(PALETTE);
      let color2 = pick(PALETTE);
      if (color2 === color) color2 = GOLD;
      rockets.push({
        x, y: height + 4,
        vx: rand(-0.5, 0.5) + (width * 0.66 - x) * 0.0015,
        vy, targetY, color, color2,
        shape: pick(SHAPES),
      });
      // flight time to the burst ≈ |vy| / gravity frames at ~60 steps/s
      playLaunch(x / width, (Math.abs(vy) / gravity / 60) * 0.85);
    };

    /** A random point on a sphere, projected — bursts look like real 3D shells. */
    const sphereDir = () => {
      const u = rand(-1, 1);
      const theta = rand(0, Math.PI * 2);
      const r = Math.sqrt(1 - u * u);
      return [r * Math.cos(theta), r * Math.sin(theta)] as const;
    };

    const explode = (r: Rocket) => {
      const S = scale;
      flashes.push({ x: r.x, y: r.y, r: rand(110, 170) * S, life: 1, color: r.color });
      const big = r.shape === 'chrysanthemum' || r.shape === 'willow' ? 1.15 : r.shape === 'ring' ? 0.8 : 1;
      playBurst(r.x / width, S * big * rand(0.85, 1.1), r.shape === 'crackle');
      const base = { trail: false, crackle: false, twinkle: false };

      switch (r.shape) {
        case 'peony': {
          const count = n(rand(140, 190));
          const power = rand(5.2, 6.6) * S;
          for (let i = 0; i < count; i++) {
            const [dx, dy] = sphereDir();
            addSpark({ ...base, x: r.x, y: r.y, vx: dx * power, vy: dy * power,
              life: 1, decay: rand(0.010, 0.015), drag: 0.955, gravity: 0.05,
              color: i % 4 === 0 ? r.color2 : r.color, width: rand(1.6, 2.4) });
          }
          break;
        }
        case 'chrysanthemum': {
          const count = n(rand(110, 150));
          const power = rand(5.5, 7) * S;
          for (let i = 0; i < count; i++) {
            const [dx, dy] = sphereDir();
            addSpark({ ...base, trail: true, x: r.x, y: r.y, vx: dx * power, vy: dy * power,
              life: 1, decay: rand(0.009, 0.013), drag: 0.957, gravity: 0.05,
              color: r.color, width: rand(1.6, 2.2) });
          }
          // a second, inner "pistil" of another colour
          for (let i = 0, m = n(50); i < m; i++) {
            const [dx, dy] = sphereDir();
            addSpark({ ...base, x: r.x, y: r.y, vx: dx * power * 0.45, vy: dy * power * 0.45,
              life: 1, decay: rand(0.016, 0.022), drag: 0.95, gravity: 0.04,
              color: r.color2, width: 2 });
          }
          break;
        }
        case 'willow': {
          const count = n(rand(120, 160));
          const power = rand(4.6, 5.8) * S;
          for (let i = 0; i < count; i++) {
            const [dx, dy] = sphereDir();
            addSpark({ ...base, trail: true, twinkle: Math.random() < 0.3, x: r.x, y: r.y,
              vx: dx * power, vy: dy * power,
              life: 1, decay: rand(0.0045, 0.0065), drag: 0.965, gravity: 0.03,
              color: GOLD, width: rand(1.4, 2) });
          }
          break;
        }
        case 'ring': {
          const count = n(80);
          const power = rand(5, 6) * S;
          const tilt = rand(0.35, 1);
          const rot = rand(0, Math.PI);
          for (let i = 0; i < count; i++) {
            const a = (Math.PI * 2 * i) / count;
            const ex = Math.cos(a), ey = Math.sin(a) * tilt;
            addSpark({ ...base, x: r.x, y: r.y,
              vx: (ex * Math.cos(rot) - ey * Math.sin(rot)) * power,
              vy: (ex * Math.sin(rot) + ey * Math.cos(rot)) * power,
              life: 1, decay: rand(0.011, 0.014), drag: 0.955, gravity: 0.045,
              color: r.color, width: 2.2 });
          }
          for (let i = 0, m = n(40); i < m; i++) {
            const [dx, dy] = sphereDir();
            addSpark({ ...base, twinkle: true, x: r.x, y: r.y, vx: dx * power * 0.35, vy: dy * power * 0.35,
              life: 1, decay: rand(0.014, 0.02), drag: 0.95, gravity: 0.04, color: r.color2, width: 1.8 });
          }
          break;
        }
        case 'palm': {
          const arms = Math.round(rand(7, 10));
          const power = rand(5.8, 7) * S;
          for (let i = 0; i < arms; i++) {
            const a = (Math.PI * 2 * i) / arms + rand(-0.1, 0.1);
            for (let k = 0, m = quality < 0.7 ? 6 : 9; k < m; k++) {
              const p = power * (1 - k * 0.045);
              addSpark({ ...base, trail: k === 0, x: r.x, y: r.y,
                vx: Math.cos(a) * p + rand(-0.15, 0.15), vy: Math.sin(a) * p + rand(-0.15, 0.15),
                life: 1, decay: rand(0.007, 0.0095), drag: 0.962, gravity: 0.045,
                color: k % 3 === 0 ? GOLD : r.color, width: k === 0 ? 3 : 2 });
            }
          }
          break;
        }
        case 'crackle': {
          const count = n(rand(90, 120));
          const power = rand(5, 6.2) * S;
          for (let i = 0; i < count; i++) {
            const [dx, dy] = sphereDir();
            addSpark({ ...base, crackle: true, x: r.x, y: r.y, vx: dx * power, vy: dy * power,
              life: 1, decay: rand(0.012, 0.016), drag: 0.955, gravity: 0.05,
              color: Math.random() < 0.5 ? GOLD : [255, 255, 255], width: 1.8 });
          }
          break;
        }
      }
    };

    let raf = 0;
    let running = false;
    let visible = true;
    let nextLaunch = 0;
    let last = 0;

    /** Physics only — drawing happens once per frame, batched. */
    const step = () => {
      // rockets: drifting up with a sparkling gold tail, burst at their height
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.x += r.vx + rand(-0.25, 0.25);
        r.y += r.vy;
        r.vy += 0.07;
        if (Math.random() < 0.5) {
          addSpark({ x: r.x, y: r.y, vx: rand(-0.6, 0.6), vy: rand(0.5, 1.6),
            life: rand(0.4, 0.7), decay: rand(0.03, 0.05), drag: 0.92, gravity: 0.04,
            color: GOLD, width: 1.2, trail: false, crackle: false, twinkle: true });
        }
        if (r.y <= r.targetY || r.vy >= -0.4) {
          explode(r);
          rockets[i] = rockets[rockets.length - 1];
          rockets.pop();
        }
      }

      // sparks: drag + gravity; dead ones removed by in-place compaction
      let keep = 0;
      const count = sparks.length; // sparks born this step are kept as-is
      for (let i = 0; i < count; i++) {
        const s = sparks[i];
        s.vx *= s.drag;
        s.vy = s.vy * s.drag + s.gravity;
        s.x += s.vx;
        s.y += s.vy;
        s.life -= s.decay;
        if (s.life <= 0) {
          if (s.crackle) {
            // pop into a little cluster of glitter
            for (let k = 0; k < 3; k++) {
              addSpark({ x: s.x, y: s.y, vx: rand(-1.4, 1.4), vy: rand(-1.4, 1.4),
                life: rand(0.35, 0.55), decay: rand(0.04, 0.07), drag: 0.9, gravity: 0.03,
                color: [255, 250, 230], width: 1.4, trail: false, crackle: false, twinkle: true });
            }
          }
          continue;
        }
        if (s.trail && Math.random() < 0.18 * quality) {
          addSpark({ x: s.x, y: s.y, vx: s.vx * 0.15, vy: s.vy * 0.15 + 0.2,
            life: 0.45, decay: rand(0.03, 0.05), drag: 0.9, gravity: 0.02,
            color: GOLD, width: 1, trail: false, crackle: false, twinkle: true });
        }
        sparks[keep++] = s;
      }
      // move sparks born during this step down after the survivors
      for (let i = count; i < sparks.length; i++) sparks[keep++] = sparks[i];
      sparks.length = keep;
    };

    // Sparks sharing a colour, brightness and width are drawn as ONE path:
    // a few dozen stroke() calls per frame instead of a thousand or more.
    const buckets = new Map<string, number[]>();
    const draw = () => {
      for (const list of buckets.values()) list.length = 0;
      for (const s of sparks) {
        const lifeQ = Math.round(s.life * 10) / 10;
        let alpha = Math.min(1, lifeQ * 1.4);
        if (s.twinkle && Math.random() < 0.35) alpha *= 0.15;
        const c = burnColor(s.color, lifeQ);
        const key = `${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.round(alpha * 10) / 10}|${Math.round(s.width)}`;
        let list = buckets.get(key);
        if (!list) { list = []; buckets.set(key, list); }
        list.push(s.px, s.py, s.x, s.y);
        s.px = s.x; s.py = s.y;
      }
      for (const [key, list] of buckets) {
        if (!list.length) continue;
        const [color, w] = key.split('|');
        ctx.strokeStyle = `rgba(${color})`;
        ctx.lineWidth = Number(w);
        ctx.beginPath();
        for (let i = 0; i < list.length; i += 4) {
          ctx.moveTo(list[i], list[i + 1]);
          ctx.lineTo(list[i + 2], list[i + 3]);
        }
        ctx.stroke();
      }
      if (buckets.size > 400) buckets.clear();

      // rocket heads
      ctx.strokeStyle = 'rgba(255,225,170,0.95)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (const r of rockets) { ctx.moveTo(r.x - r.vx * 2, r.y - r.vy * 2); ctx.lineTo(r.x, r.y); }
      ctx.stroke();
    };

    // If frames run slow anyway, quietly lower the spark budget.
    let slowFrames = 0;

    const frame = (now: number) => {
      if (!running) return;
      const dt = now - last;
      last = now;
      if (dt > 24 && dt < 200) slowFrames++;
      else if (slowFrames > 0) slowFrames--;
      if (slowFrames > 30 && quality > 0.3) { quality *= 0.8; slowFrames = 0; }
      // ~60 physics steps/s whatever the refresh rate; never more than 2 per
      // frame, so a slow device isn't asked to do even more work
      const steps = Math.min(2, Math.max(1, Math.round(dt / 16.7)));

      // fade the previous frame: leaves glowing trails behind every spark
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, 0, width, height);

      // additive light, like real burning sparks
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      if (now >= nextLaunch) {
        // a near non-stop barrage, with an occasional finale-style rapid fire
        // phones / low-end: the calmer pace (the barrage stutters there)
        const finale = !lowEnd && Math.random() < 0.08;
        const volley = finale ? Math.round(rand(6, 9))
          : Math.random() < (lowEnd ? 0.2 : 0.3) ? Math.round(rand(3, lowEnd ? 4 : 5))
          : Math.random() < 0.5 ? 2 : 1;
        launch();
        for (let v = 1; v < volley; v++) setTimeout(launch, v * (finale ? rand(90, 160) : rand(140, 300)));
        nextLaunch = now + (finale ? rand(2200, 3000)
          : lowEnd ? rand(volley > 2 ? 1800 : 800, volley > 2 ? 2600 : 1500)
          : volley > 2 ? rand(1100, 1600) : rand(380, 800));
      }

      for (let k = 0; k < steps; k++) step();
      draw();

      // burst flashes: a short bloom of coloured light around each shell
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        g.addColorStop(0, `rgba(255,255,255,${0.55 * f.life})`);
        g.addColorStop(0.25, rgba(f.color, 0.35 * f.life));
        g.addColorStop(1, rgba(f.color, 0));
        ctx.fillStyle = g;
        ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
        f.life -= 0.12;
        if (f.life <= 0) { flashes[i] = flashes[flashes.length - 1]; flashes.pop(); }
      }

      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    };

    const update = () => {
      const shouldRun = visible && !document.hidden;
      if (shouldRun && !running) {
        running = true;
        last = performance.now();
        nextLaunch = last + 300;
        raf = requestAnimationFrame(frame);
      } else if (!shouldRun && running) {
        running = false;
        cancelAnimationFrame(raf);
      }
    };

    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
    io.observe(canvas);
    document.addEventListener('visibilitychange', update);
    update();

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={cn('pointer-events-none absolute inset-0 h-full w-full', className)} />;
}
