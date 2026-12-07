/**
 * Traditional (public-domain) carol melodies, written as "NOTE:beats" tokens.
 * NOTE is scientific pitch (C4 = middle C, # for sharp) or R for a rest.
 * Synthesised in the browser by carol-player — no audio files or recordings.
 */
export interface Carol {
  title: string;
  /** Beats per minute */
  bpm: number;
  melody: string;
}

export const CAROLS: Carol[] = [
  {
    title: 'Jingle Bells',
    bpm: 168,
    melody: `
      E4:1 E4:1 E4:2  E4:1 E4:1 E4:2  E4:1 G4:1 C4:1.5 D4:0.5 E4:4
      F4:1 F4:1 F4:1.5 F4:0.5  F4:1 E4:1 E4:1 E4:0.5 E4:0.5  E4:1 D4:1 D4:1 E4:1  D4:2 G4:2
      E4:1 E4:1 E4:2  E4:1 E4:1 E4:2  E4:1 G4:1 C4:1.5 D4:0.5 E4:4
      F4:1 F4:1 F4:1.5 F4:0.5  F4:1 E4:1 E4:1 E4:0.5 E4:0.5  G4:1 G4:1 F4:1 D4:1  C4:4`,
  },
  {
    title: 'We Wish You a Merry Christmas',
    bpm: 150,
    melody: `
      D4:1
      G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5  E4:1 E4:1 E4:1
      A4:1 A4:0.5 B4:0.5 A4:0.5 G4:0.5  F#4:1 D4:1 D4:1
      B4:1 B4:0.5 C5:0.5 B4:0.5 A4:0.5  G4:1 E4:1 D4:0.5 D4:0.5
      E4:1 A4:1 F#4:1  G4:3`,
  },
  {
    title: 'Silent Night',
    bpm: 96,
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
