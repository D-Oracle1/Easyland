/**
 * Traditional (public-domain) carol melodies, written as "NOTE:beats" tokens.
 * NOTE is scientific pitch (C4 = middle C, # for sharp) or R for a rest.
 * Synthesised in the browser by carol-player — no audio files or recordings.
 * Each carol has a chord track so it plays harmonised, not just a tune.
 */
export interface Carol {
  title: string;
  /** Beats per minute */
  bpm: number;
  /** Beats per bar (for accents and the bass pattern) */
  meter: number;
  melody: string;
  /** Harmony as "CHORD:beats" tokens (C, Am, G7, F#m, D7 …; R = none) */
  chords: string;
  /** Sleigh bells on the beat (lively carols only) */
  sleighBells?: boolean;
}

export const CAROLS: Carol[] = [
  {
    title: 'Jingle Bells',
    bpm: 168,
    meter: 4,
    sleighBells: true,
    chords: 'C:4 C:4 C:4 C:4 F:4 C:4 D7:4 G7:4 C:4 C:4 C:4 C:4 F:4 C:4 G7:4 C:4',
    melody: `
      E4:1 E4:1 E4:2  E4:1 E4:1 E4:2  E4:1 G4:1 C4:1.5 D4:0.5 E4:4
      F4:1 F4:1 F4:1.5 F4:0.5  F4:1 E4:1 E4:1 E4:0.5 E4:0.5  E4:1 D4:1 D4:1 E4:1  D4:2 G4:2
      E4:1 E4:1 E4:2  E4:1 E4:1 E4:2  E4:1 G4:1 C4:1.5 D4:0.5 E4:4
      F4:1 F4:1 F4:1.5 F4:0.5  F4:1 E4:1 E4:1 E4:0.5 E4:0.5  G4:1 G4:1 F4:1 D4:1  C4:4`,
  },
  {
    title: 'We Wish You a Merry Christmas',
    bpm: 150,
    meter: 3,
    sleighBells: true,
    chords: 'R:1 G:3 C:3 A7:3 D:3 B7:3 Em:3 C:1 D7:2 G:3 G:3 D:3 Em:2 A7:1 D:3 G:3 G:3 C:1 D7:2 G:3',
    melody: `
      D4:1
      G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5  E4:1 E4:1 E4:1
      A4:1 A4:0.5 B4:0.5 A4:0.5 G4:0.5  F#4:1 D4:1 D4:1
      B4:1 B4:0.5 C5:0.5 B4:0.5 A4:0.5  G4:1 E4:1 D4:0.5 D4:0.5
      E4:1 A4:1 F#4:1  G4:2 D4:1
      G4:1 G4:1 G4:1  F#4:2 F#4:1  G4:1 F#4:1 E4:1  D4:2 A4:1
      B4:1 A4:1 G4:1  D5:1 D4:1 D4:0.5 D4:0.5  E4:1 A4:1 F#4:1  G4:3`,
  },
  {
    title: 'Silent Night',
    bpm: 96,
    meter: 6,
    chords: 'C:6 C:6 G7:6 C:6 F:6 C:6 F:6 C:6 G7:6 C:6 C:3 G7:3 C:6',
    melody: `
      G4:1.5 A4:0.5 G4:1 E4:3  G4:1.5 A4:0.5 G4:1 E4:3
      D5:2 D5:1 B4:3  C5:2 C5:1 G4:3
      A4:2 A4:1 C5:1.5 B4:0.5 A4:1  G4:1.5 A4:0.5 G4:1 E4:3
      A4:2 A4:1 C5:1.5 B4:0.5 A4:1  G4:1.5 A4:0.5 G4:1 E4:3
      D5:2 D5:1 F5:1.5 D5:0.5 B4:1  C5:3 E5:3
      C5:1 G4:1 E4:1 G4:1.5 F4:0.5 D4:1  C4:6`,
  },
  {
    title: 'Deck the Halls',
    bpm: 150,
    meter: 4,
    sleighBells: true,
    chords: 'C:4 C:4 G7:2 C:2 C:1 G7:1 C:2 C:4 C:4 G7:2 C:2 C:1 G7:1 C:2 G7:4 C:2 G:2 G:2 D7:2 G:1 D7:1 G:2 C:4 C:4 F:2 C:2 C:1 G7:1 C:2',
    melody: `
      G4:1.5 F4:0.5 E4:1 D4:1  C4:1 D4:1 E4:1 C4:1
      D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5  C4:1 B3:1 C4:2
      G4:1.5 F4:0.5 E4:1 D4:1  C4:1 D4:1 E4:1 C4:1
      D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5  C4:1 B3:1 C4:2
      D4:1.5 E4:0.5 F4:1 D4:1  E4:1.5 F4:0.5 G4:1 D4:1
      E4:0.5 F#4:0.5 G4:1 A4:0.5 B4:0.5 C5:1  B4:1 A4:1 G4:2
      G4:1.5 F4:0.5 E4:1 D4:1  C4:1 D4:1 E4:1 C4:1
      A4:0.5 A4:0.5 A4:0.5 A4:0.5 G4:1.5 F4:0.5  E4:1 D4:1 C4:2`,
  },
  {
    title: 'Joy to the World',
    bpm: 120,
    meter: 4,
    chords: 'C:4 C:3 F:1 C:2 G7:2 C:3 G:1 F:4 G:4 C:5 C:4 C:2 G7:1 C:1 C:4 C:2 G7:1 C:1 C:8 G7:8 C:3 F:1 C:2 G7:1 C:1 C:2 G7:2 C:4',
    melody: `
      C5:2 B4:1.5 A4:0.5 G4:3 F4:1  E4:2 D4:2 C4:3
      G4:1 A4:3 A4:1 B4:3 B4:1 C5:4 R:1
      C5:1 C5:1 B4:1 A4:1 G4:1 G4:1.5 F4:0.5 E4:1
      C5:1 C5:1 B4:1 A4:1 G4:1 G4:1.5 F4:0.5 E4:1
      E4:1 E4:1 E4:1 E4:0.5 F4:0.5 G4:3 F4:0.5 E4:0.5
      D4:1 D4:1 D4:1 D4:0.5 E4:0.5 F4:3 E4:0.5 D4:0.5
      C4:1 C5:2 A4:1 G4:1.5 F4:0.5 E4:1 F4:1 E4:2 D4:2 C4:4`,
  },
];

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "F#4" → frequency in Hz; null for a rest. */
export function noteFrequency(note: string): number | null {
  const m = /^([A-G])(#|b)?(\d)$/.exec(note);
  if (!m) return null;
  const midi = 12 * (Number(m[3]) + 1) + SEMITONES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function parseMelody(melody: string): { freq: number | null; beats: number }[] {
  return melody
    .trim()
    .split(/\s+/)
    .map((token) => {
      const [note, beats] = token.split(':');
      return { freq: noteFrequency(note), beats: Number(beats) || 1 };
    });
}

const CHORD_INTERVALS: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6],
};

export interface ChordEvent { root: number | null; intervals: number[]; beats: number }

/** "G7:2" → MIDI root (octave 3) + intervals; root null for a rest. */
export function parseChords(chords: string): ChordEvent[] {
  return chords.trim().split(/\s+/).map((token) => {
    const [name, beats] = token.split(':');
    const m = /^([A-G])(#|b)?(m7|maj7|m|7|dim)?$/.exec(name);
    if (!m) return { root: null, intervals: [], beats: Number(beats) || 1 };
    const root = 48 + SEMITONES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return { root, intervals: CHORD_INTERVALS[m[3] ?? ''], beats: Number(beats) || 1 };
  });
}

export const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
