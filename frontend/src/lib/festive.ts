'use client';

import { useEffect, useState } from 'react';
import { apiUrl } from './api';

/**
 * Christmas switches set by admins (Dashboard → Christmas). Volumes are a
 * percentage of the default mix: 100 = as designed, 0 = silent, up to 150.
 */
export interface FestiveSettings {
  carolsEnabled: boolean;
  carolsVolume: number;
  fireworksEnabled: boolean;
  fireworksSoundEnabled: boolean;
  fireworksVolume: number;
}

export const DEFAULT_FESTIVE: FestiveSettings = {
  carolsEnabled: true,
  carolsVolume: 100,
  fireworksEnabled: true,
  fireworksSoundEnabled: true,
  fireworksVolume: 100,
};

const CHANNEL = 'easyland-festive';
const REFRESH_MS = 60_000;

let current: FestiveSettings = DEFAULT_FESTIVE;
let loaded = false;
let inflight: Promise<void> | null = null;
const listeners = new Set<(s: FestiveSettings) => void>();

function set(next: FestiveSettings) {
  current = { ...DEFAULT_FESTIVE, ...next };
  loaded = true;
  listeners.forEach((l) => l(current));
}

function refresh(): Promise<void> {
  if (inflight) return inflight;
  inflight = fetch(apiUrl('/settings/festive'), { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((raw) => {
      const data = raw && typeof raw === 'object' && 'data' in raw ? raw.data : raw;
      if (data && typeof data === 'object') set(data);
    })
    .catch(() => undefined)
    .finally(() => { inflight = null; });
  return inflight;
}

/** Tell other open tabs (e.g. the home page) about a change saved in this one. */
export function broadcastFestive(next: FestiveSettings) {
  set(next);
  try {
    const ch = new BroadcastChannel(CHANNEL);
    ch.postMessage(next);
    ch.close();
  } catch { /* unsupported */ }
}

/**
 * Live festive settings: fetched once, re-checked every minute while the tab
 * is visible, and updated instantly when an admin saves in another tab.
 * `ready` is false until the first answer from the server.
 */
export function useFestiveSettings(): { settings: FestiveSettings; ready: boolean } {
  const [state, setState] = useState({ settings: current, ready: loaded });

  useEffect(() => {
    const onChange = (s: FestiveSettings) => setState({ settings: s, ready: true });
    listeners.add(onChange);
    if (!loaded) void refresh();
    else onChange(current);

    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, REFRESH_MS);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);

    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel(CHANNEL);
      ch.onmessage = (e) => { if (e.data && typeof e.data === 'object') set(e.data); };
    } catch { /* unsupported */ }

    return () => {
      listeners.delete(onChange);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      ch?.close();
    };
  }, []);

  return state;
}
