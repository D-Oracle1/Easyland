'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

// Saturated colours so bursts stay visible over light photos and flyers.
const COLORS = ['#ffbe0b', '#9be22d', '#ff006e', '#ff5400', '#00b4d8', '#c77dff', '#ef233c'];

interface Rocket { x: number; y: number; vx: number; vy: number; targetY: number; color: string }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; decay: number; color: string; size: number }

/**
 * Canvas fireworks that fill their (positioned) parent. Click-through, paused
 * when off-screen or in a background tab, and off for reduced-motion users.
 * Rockets launch on the right two-thirds so the headline stays readable.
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
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const rockets: Rocket[] = [];
    const sparks: Spark[] = [];
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

    const launch = () => {
      const x = width * rand(0.38, 0.95);
      rockets.push({
        x, y: height,
        vx: rand(-0.6, 0.6),
        vy: -rand(7, 10) * Math.min(1, height / 600),
        targetY: height * rand(0.12, 0.42),
        color: pick(COLORS),
      });
    };

    const explode = (r: Rocket) => {
      const count = Math.round(rand(60, 90));
      const second = Math.random() < 0.35 ? pick(COLORS) : r.color;
      const power = rand(2.6, 4.8);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + rand(-0.05, 0.05);
        const speed = power * rand(0.55, 1);
        sparks.push({
          x: r.x, y: r.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: rand(0.011, 0.02),
          color: i % 3 === 0 ? second : r.color,
          size: rand(1.8, 3),
        });
      }
    };

    let raf = 0;
    let running = false;
    let visible = true;
    let nextLaunch = 0;

    const frame = (now: number) => {
      if (!running) return;
      // fade previous frame to leave short trails
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 10;

      if (now >= nextLaunch) {
        launch();
        if (Math.random() < 0.3) setTimeout(launch, 220);
        nextLaunch = now + rand(900, 1900);
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.x += r.vx;
        r.y += r.vy;
        r.vy *= 0.985;
        ctx.fillStyle = r.color;
        ctx.shadowColor = r.color;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
        if (r.y <= r.targetY || r.vy > -1.2) {
          explode(r);
          rockets.splice(i, 1);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.vx *= 0.975;
        s.vy = s.vy * 0.975 + 0.045; // drag + gravity
        s.x += s.vx;
        s.y += s.vy;
        s.life -= s.decay;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (0.6 + s.life * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    const update = () => {
      const shouldRun = visible && !document.hidden;
      if (shouldRun && !running) {
        running = true;
        nextLaunch = performance.now() + 300;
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
