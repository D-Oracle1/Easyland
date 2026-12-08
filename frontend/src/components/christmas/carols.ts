/**
 * Traditional (public-domain) carol melodies — the newer ones transcribed from
 * flutetunes.com melody files — written as "NOTE:beats" tokens.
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
  {
    title: 'O Come, All Ye Faithful',
    bpm: 96,
    meter: 4,
    chords: 'A:1 A:4 E:4 A:1 E:1 A:1 D:1 A:2 E:1 A:1 A:2 E:1 D:1 E:1 A:1 E:1 A:1 E:2 B7:2 E:4 A:2 E7:1 A:1 D:2 A:2 E:1 A:1 D:1 E:1 E:3 A:1 A:1 E:1 A:1 E:1 A:4 A:1 E:1 A:1 D:1 A:2 E:1 A:1 D:1 A:1 E:1 A:1 E:2 A:1 D:1 A:2 E:2 A:3',
    melody: `
      A4:1 A4:2 E4:1 A4:1 B4:2 E4:2 C#5:1 B4:1 C#5:1 D5:1 C#5:2 B4:1
      A4:1 A4:2 G#4:1 F#4:1 G#4:1 A4:1 B4:1 C#5:1 G#4:2 F#4:1.5 E4:0.5 E4:4
      E5:2 D5:1 C#5:1 D5:2 C#5:2 B4:1 C#5:1 A4:1 B4:1 G#4:1.5 F#4:0.5 E4:1
      A4:1 A4:1 G#4:1 A4:1 B4:1 A4:2 E4:1 C#5:1 C#5:1 B4:1 C#5:1 D5:1
      C#5:2 B4:1 C#5:1 D5:1 C#5:1 B4:1 A4:1 G#4:2 A4:1 D5:1 C#5:2 B4:1.5
      A4:0.5 A4:3`,
  },
  {
    title: 'Angels We Have Heard on High',
    bpm: 100,
    meter: 4,
    sleighBells: true,
    chords: 'F:4 C7:2 F:2 F:1 C:1 F:2 F:1.5 C:0.5 F:2 F:4 C7:2 F:2 F:1 C:1 F:2 F:1.5 C:0.5 F:2 F:4 Bb:2 C:2 F:2 Dm:2 Gm:2 C:2 F:1 C:1 F:1 Bb:1 F:2 C:2 F:4 Bb:2 C:2 F:2 Dm:2 Gm:2 C:2 F:1 C:1 F:1 Bb:1 F:2 C:2 F:4',
    melody: `
      A4:1 A4:1 A4:1 C5:1 C5:1.5 A#4:0.5 A4:2 A4:1 G4:1 A4:1 C5:1 A4:1.5
      G4:0.5 F4:2 A4:1 A4:1 A4:1 C5:1 C5:1.5 A#4:0.5 A4:2 A4:1 G4:1 A4:1
      C5:1 A4:1.5 G4:0.5 F4:2 C5:2 D5:0.5 C5:0.5 A#4:0.5 A4:0.5 A#4:2 C5:0.5 A#4:0.5
      A4:0.5 G4:0.5 A4:2 A#4:0.5 A4:0.5 G4:0.5 F4:0.5 G4:1.5 G4:0.5 C4:2 F4:1 G4:1
      A4:1 A#4:1 A4:2 G4:2 C5:2 D5:0.5 C5:0.5 A#4:0.5 A4:0.5 A#4:2 C5:0.5 A#4:0.5
      A4:0.5 G4:0.5 A4:2 A#4:0.5 A4:0.5 G4:0.5 F4:0.5 G4:1.5 G4:0.5 C4:2 F4:1 G4:1
      A4:1 A#4:1 A4:2 G4:2 F4:4`,
  },
  {
    title: 'Hark! The Herald Angels Sing',
    bpm: 108,
    meter: 4,
    chords: 'C:1 F:4 F:2 C:1 F:1 F:2 C7:1 F:1 C:1 F:2 C:1 F:4 F:2 C:1 F:1 C:4 G:1 C:3 F:3 Bb:1 F:2 C:1 F:1 F:3 Bb:1 F:1 C:2 Gm:1 Bb:2 F:1 Bb:1 F:1 Gm:2 C:1 F:3 Bb:1 C:1 F:2 Bb:1 Bb:2 F:1 Bb:1 F:1 Gm:2 C:1 F:3 Bb:1 C:1 F:2',
    melody: `
      C4:1 F4:1 F4:1.5 E4:0.5 F4:1 A4:1 A4:1 G4:1 C5:1 C5:1 C5:1.5 A#4:0.5
      A4:1 G4:1 A4:2 C4:1 F4:1 F4:1.5 E4:0.5 F4:1 A4:1 A4:1 G4:1 C5:1
      G4:1 G4:1.5 E4:0.5 E4:1 D4:1 C4:2 C5:1 C5:1 C5:1 F4:1 A#4:1 A4:1
      A4:1 G4:1 C5:1 C5:1 C5:1 F4:1 A#4:1 A4:1 G4:2 D5:1 D5:1 D5:1
      C5:1 A#4:1 A4:1 A#4:2 G4:1 A4:0.5 A#4:0.5 C5:1.5 F4:0.5 F4:1 G4:1 A4:2
      D5:1.5 D5:0.5 D5:1 C5:1 A#4:1 A4:1 A#4:2 G4:1 A4:0.5 A#4:0.5 C5:1.5 F4:0.5
      F4:1 G4:1 F4:2`,
  },
  {
    title: 'O Holy Night',
    bpm: 66,
    meter: 4,
    chords: 'C:0.25 C:4 F:2 C:2 C:4 G7:2 C:2 C:2 G7:2 C:4 F:2 C:2 C:1 B7:2 Em:1 Em:1 Am:1 Em:2 Em:2 C:1 F:1 G:2 C:2 F:1 C:1 G:1 F:1 G:2 C:2 C:2 Am:3 Em:5 G:3 Dm:1 F:2 C:2 C:2 G:2 C:3 G:1 C:3 F:1 G:3 G:5 C:3 G:1 C:2 G:1 C:3',
    melody: `
      E4:0.25 E4:1.75 A4:0.25 G4:1.75 G4:0.25 A4:0.75 A4:0.25 F4:0.75 A4:0.25 C5:2 G4:0.5 R:0.25
      G4:0.25 E4:0.75 D4:0.25 C4:0.75 C4:0.25 E4:0.75 F4:0.25 G4:1 F4:0.75 D4:0.25 C4:2 R:4
      E4:1 E4:0.75 E4:0.25 G4:1.75 G4:0.25 A4:0.75 A4:0.25 F4:0.75 A4:0.25 C5:2 G4:0.5 R:0.25
      G4:0.25 F#4:0.75 E4:0.25 B4:1 G4:0.75 A4:0.25 B4:1 C5:0.75 B4:0.25 E4:2 R:1.75 G4:0.25
      G4:1 A4:1 D4:1 G4:0.75 G4:0.25 A4:0.75 G4:0.25 C5:0.75 E4:0.25 A4:1 G4:0.5 R:0.25
      G4:0.25 G4:1 A4:1 D4:1 G4:0.75 G4:0.25 A4:0.75 G4:0.25 C5:0.75 E4:0.25 G4:1.5 R:0.5
      C5:3 B4:0.75 A4:0.25 B4:3.5 R:0.25 B4:0.25 D5:2.75 A4:0.25 A4:0.75 A4:0.25 C5:2 C5:1
      R:0.75 C5:0.25 E5:2 D5:1.75 G4:0.25 C5:3 B4:0.75 A4:0.25 G4:2.75 G4:0.25 A4:0.75 G4:0.25
      G4:3 R:0.75 C5:0.25 D5:3.75 G4:0.25 E5:3 D5:0.75 D5:0.25 C5:2 B4:0.75 B4:0.25 C5:0.75
      D5:0.25 C5:2`,
  },
  {
    title: 'O Christmas Tree',
    bpm: 92,
    meter: 3,
    chords: 'D:1 G:3 G:3 D:1 C:1 D:1 D:1 G:2 G:1 C:2 D7:3 D7:3 G:3 G:2 D:1 G:3 D:1 C:1 D:1 D:1 G:1',
    melody: `
      D4:1 G4:0.75 G4:0.25 G4:1.5 A4:0.5 B4:0.75 B4:0.25 B4:1.5 B4:0.5 A4:0.5 B4:0.5 C5:1
      F#4:1 A4:1 G4:1 R:0.5 D5:0.5 D5:0.5 B4:0.5 E5:1.5 D5:0.5 D5:0.5 C5:0.5 C5:1.5
      C5:0.5 C5:0.5 A4:0.5 D5:1.5 C5:0.5 C5:0.5 B4:0.5 B4:1 R:0.5 D4:0.5 G4:0.75 G4:0.25
      G4:1 A4:1 B4:0.75 B4:0.25 B4:1.5 B4:0.5 A4:0.5 B4:0.5 C5:1 F#4:1 A4:1 G4:1`,
  },
  {
    title: 'The First Noel',
    bpm: 104,
    meter: 3,
    chords: 'D:1 D:3 D:2 A:1 D:1 A:1 G:1 D:2 A:1 D:1 A:1 G:1 D:1 G:1 A:1 D:1 A7:2 D:3 D:3 D:2 A:1 D:1 A:1 G:1 D:2 A:1 D:1 A:1 G:1 D:1 G:1 A:1 D:1 A7:2 D:3 D:3 D:2 A:1 G:3 D:3 D:1 A:1 G:1 D:1 G:1 A:1 D:1 A7:2 D:2',
    melody: `
      F#4:0.5 E4:0.5 D4:1.5 E4:0.5 F#4:0.5 G4:0.5 A4:2 B4:0.5 C#5:0.5 D5:1 C#5:1 B4:1
      A4:2 B4:0.5 C#5:0.5 D5:1 C#5:1 B4:1 A4:1 B4:1 C#5:1 D5:1 A4:1 G4:1
      F#4:2 F#4:0.5 E4:0.5 D4:1.5 E4:0.5 F#4:0.5 G4:0.5 A4:2 B4:0.5 C#5:0.5 D5:1 C#5:1
      B4:1 A4:2 B4:0.5 C#5:0.5 D5:1 C#5:1 B4:1 A4:1 B4:1 C#5:1 D5:1 A4:1
      G4:1 F#4:2 F#4:0.5 E4:0.5 D4:1.5 E4:0.5 F#4:0.5 G4:0.5 A4:2 D5:0.5 C#5:0.5 B4:2
      B4:1 A4:3 D5:1 C#5:1 B4:1 A4:1 B4:1 C#5:1 D5:1 A4:1 G4:1 F#4:2`,
  },
  {
    title: 'God Rest Ye Merry, Gentlemen',
    bpm: 126,
    meter: 4,
    sleighBells: true,
    chords: 'Em:1 Em:3 D:1 C:1 B7:1 Em:1 D:1 C:1 D:1 G:1 D:1 B:3 Em:1 Em:3 D:1 C:1 B7:1 Em:1 D:1 C:1 D:1 G:1 D:1 Em:3 G:1 Am:2 G:1 C:1 G:1 C:1 G:1 D:1 Em:1 C:1 D:1 Em:1 D:2 Em:1 D:1 G:2 C:1 G:1 Em:1 D:1 C:1 B7:1 Em:4 Am:2 C:1 D:1 Em:1 Am:1 G:1 C:1 Em:1 D:1 C:1 B7:1 Em:3',
    melody: `
      E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1
      A4:1 B4:3 E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1
      F#4:1 G4:1 A4:1 B4:3 B4:1 C5:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1
      A4:1 G4:1 E4:1 F#4:1 G4:1 A4:2 G4:1 A4:1 B4:2 C5:1 B4:1 B4:1
      A4:1 G4:1 F#4:1 E4:2 G4:0.5 F#4:0.5 E4:1 A4:2 G4:1 A4:1 B4:1 C5:1
      D5:1 E5:1 B4:1 A4:1 G4:1 F#4:1 E4:3`,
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
