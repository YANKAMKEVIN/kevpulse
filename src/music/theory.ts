const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C4" -> 60, "F#3" -> 54, "Bb2" -> 46. */
export function midi(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Note invalide : ${name}`);
  const base = NAMES[m[1] as string] as number;
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return base + acc + (Number(m[3]) + 1) * 12;
}

export const midiToFreq = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);

const QUALITIES: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  sus4: [0, 5, 7],
  dim: [0, 3, 6],
  m9: [0, 3, 7, 10, 14],
  add9: [0, 4, 7, 14],
};

/** "Dm7@3" -> notes MIDI de l'accord, fondamentale à l'octave 3. */
export function chord(symbol: string): number[] {
  const [body, octStr] = symbol.split('@');
  const m = /^([A-G][#b]?)(.*)$/.exec(body ?? '');
  if (!m) throw new Error(`Accord invalide : ${symbol}`);
  const quality = QUALITIES[m[2] ?? ''];
  if (!quality) throw new Error(`Qualité d'accord inconnue : ${symbol}`);
  const root = midi(`${m[1]}${octStr ?? '3'}`);
  return quality.map((i) => root + i);
}

/** Fondamentale d'un accord (pour la basse). */
export const chordRoot = (symbol: string): number => chord(symbol)[0] as number;
