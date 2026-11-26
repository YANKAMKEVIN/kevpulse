import { chord, chordRoot, midi } from './theory';
import { TempoMap } from './tempo';
import type { Cue, DrumPattern, InstrumentId, NoteEvent, SectionDef, SongDef, Voice } from './song';

export interface ParsedNote {
  step: number;
  steps: number;
  pitches: number[];
}

/** Analyse un motif "D4:2 _:2 F4+A4:4" en notes positionnées (en pas de 1/16). */
export function parseMotif(motif: string, octaveShift = 0): { notes: ParsedNote[]; length: number } {
  const notes: ParsedNote[] = [];
  let step = 0;
  for (const token of motif.trim().split(/\s+/)) {
    if (!token) continue;
    const [body, lenStr] = token.split(':');
    const steps = lenStr === undefined ? 2 : Number(lenStr);
    if (!Number.isFinite(steps) || steps <= 0) throw new Error(`Durée invalide dans le motif : ${token}`);
    if (body !== '_') {
      const pitches = (body ?? '').split('+').map((n) => midi(n) + octaveShift * 12);
      notes.push({ step, steps, pitches });
    }
    step += steps;
  }
  if (step % 16 !== 0) throw new Error(`Motif de longueur ${step} pas multiple d'une mesure : "${motif}"`);
  return { notes, length: step / 16 };
}

export interface ArrangedSong {
  def: SongDef;
  tempo: TempoMap;
  events: NoteEvent[];
  sectionStarts: number[];
  totalBars: number;
  duration: number;
}

const DRUM_KEYS: Array<[keyof DrumPattern, InstrumentId]> = [
  ['kick', 'kick'], ['snare', 'snare'], ['clap', 'clap'], ['hat', 'hat'], ['openhat', 'openhat'], ['rim', 'rim'],
];

class Builder {
  readonly events: NoteEvent[] = [];
  constructor(readonly tempo: TempoMap) {}

  add(inst: InstrumentId, bar: number, step: number, steps: number, pitches: number[], vel: number, cue?: Cue): void {
    const time = this.tempo.time(bar, step);
    const end = this.tempo.time(bar, step + steps);
    const ev: NoteEvent = { inst, time, dur: Math.max(0.01, end - time), pitches, vel, bar, step, steps };
    if (cue) ev.cue = cue;
    this.events.push(ev);
  }
}

function drums(b: Builder, pat: DrumPattern, bar: number, gain: number): void {
  for (const [key, inst] of DRUM_KEYS) {
    const line = pat[key];
    if (!line) continue;
    for (let i = 0; i < 16; i++) {
      const c = line[i];
      if (c === 'x' || c === 'X') b.add(inst, bar, i, 1, [0], (c === 'X' ? 1 : 0.72) * gain);
    }
  }
}

function bassLine(b: Builder, def: SongDef, bar: number, symbol: string): void {
  const root = chordRoot(`${symbol.split('@')[0]}@${def.bass.octave}`);
  const p = def.bass.pattern;
  for (let i = 0; i < 16; i++) {
    const c = p[i];
    if (!c || c === '.' || c === '-') continue;
    let len = 1;
    while (p[i + len] === '-') len++;
    const pitch = c === 'o' ? root + 12 : c === '5' ? root + 7 : c === '3' ? root + 3 : root;
    b.add(def.bass.inst, bar, i, len, [pitch], c === 'X' ? 1 : 0.8);
  }
}

function padChords(b: Builder, def: SongDef, bar: number, symbol: string, vel: number): void {
  const notes = chord(symbol);
  const rhythm = def.pad.rhythm;
  if (!rhythm) {
    b.add(def.pad.inst, bar, 0, 16, notes, vel);
    return;
  }
  for (let i = 0; i < 16; i++) {
    if (rhythm[i] !== 'x') continue;
    let len = 1;
    while (rhythm[i + len] === '-') len++;
    b.add(def.pad.inst, bar, i, len, notes, vel);
  }
}

/** Joue la mesure `barInPhrase` d'un motif de voix. */
function voiceBar(b: Builder, voice: Voice, motifIndex: number, barInPhrase: number, bar: number, vel: number, cue?: Cue): number {
  const motif = voice.motifs[motifIndex % voice.motifs.length] as string;
  const { notes, length } = parseMotif(motif, voice.octaveShift ?? 0);
  const local = barInPhrase % length;
  for (const n of notes) {
    if (Math.floor(n.step / 16) !== local) continue;
    b.add(voice.inst, bar, n.step % 16, n.steps, n.pitches, vel, cue);
  }
  return length;
}

/** Arrange une chanson : batterie, basse, nappes et voix « héros »/« boss » balisées pour la chorégraphie. */
export function arrange(def: SongDef): ArrangedSong {
  const totalBars = def.sections.reduce((n, s) => n + s.bars, 0);
  const beat0 = 60 / (def.tempo[0]?.bpm ?? 120);
  const tempo = new TempoMap(def.tempo, totalBars, def.leadInBeats * beat0, def.swing ?? 0);
  const b = new Builder(tempo);
  const sectionStarts: number[] = [];
  let bar = 0;
  let heroMotif = 0;
  let bossMotif = 0;

  for (const sec of def.sections) {
    sectionStarts.push(bar);
    let phraseBar = 0;
    let turn: Cue = sec.role === 'duel' ? 'boss' : 'hero';
    for (let i = 0; i < sec.bars; i++, bar++) {
      const symbol = def.progression[bar % def.progression.length] as string;
      const last = i === sec.bars - 1;
      arrangeBar(b, def, sec, bar, i, symbol, last);

      const cueOn = sec.role !== 'intro' && sec.role !== 'outro' && sec.role !== 'break';
      const vel = 0.6 + sec.intensity * 0.12;
      if (sec.role === 'hero') {
        const len = voiceBar(b, def.hero, heroMotif, phraseBar, bar, vel, 'hero');
        if (++phraseBar >= len) { phraseBar = 0; heroMotif++; }
      } else if (sec.role === 'boss') {
        const len = voiceBar(b, def.boss, bossMotif, phraseBar, bar, vel, 'boss');
        if (++phraseBar >= len) { phraseBar = 0; bossMotif++; }
      } else if (cueOn) {
        // duel / climax : appel (boss) et réponse (héros) en alternance de phrases
        const voice = turn === 'boss' ? def.boss : def.hero;
        const idx = turn === 'boss' ? bossMotif : heroMotif;
        const len = voiceBar(b, voice, idx, phraseBar, bar, vel, turn);
        if (++phraseBar >= len) {
          phraseBar = 0;
          if (turn === 'boss') bossMotif++; else heroMotif++;
          turn = turn === 'boss' ? 'hero' : 'boss';
        }
      } else if (sec.role === 'break' && i % 2 === 0) {
        // la voix du boss rôde, sans attaque
        voiceBar(b, def.boss, bossMotif, 0, bar, 0.45);
      }
      if (sec.role === 'break' && last) {
        for (let s = 8; s < 16; s += 2) b.add('snare', bar, s, 1, [0], 0.5 + s * 0.03, 'hero');
      }
    }
  }
  b.events.sort((x, y) => x.time - y.time || x.inst.localeCompare(y.inst));
  return { def, tempo, events: b.events, sectionStarts, totalBars, duration: tempo.duration + 2.5 };
}

function arrangeBar(b: Builder, def: SongDef, sec: SectionDef, bar: number, i: number, symbol: string, last: boolean): void {
  const intensity = sec.role === 'outro' ? (Math.max(0, sec.intensity - (i >= sec.bars - 2 ? 1 : 0)) as 0 | 1 | 2 | 3) : sec.intensity;
  const finalBar = sec.role === 'outro' && last;
  if (i === 0 && sec.intensity >= 2) b.add('crash', bar, 0, 16, [0], 0.8);
  if (!finalBar) {
    if (!(sec.role === 'intro' && sec.intensity === 0)) drums(b, def.drums[intensity], bar, sec.role === 'break' ? 0.6 : 1);
    if (sec.intensity >= 1 && sec.role !== 'break') bassLine(b, def, bar, symbol);
    padChords(b, def, bar, symbol, sec.role === 'break' || sec.role === 'intro' ? 0.75 : 0.55);
  } else {
    b.add('kick', bar, 0, 1, [0], 1);
    b.add('crash', bar, 0, 16, [0], 1);
    b.add(def.pad.inst, bar, 0, 16, chord(symbol), 0.7);
    b.add(def.bass.inst, bar, 0, 8, [chordRoot(`${symbol.split('@')[0]}@${def.bass.octave}`)], 1);
  }
  if (last && (sec.role === 'intro' || sec.role === 'break')) b.add('riser', bar, 0, 16, [0], 0.7);
  def.flavour?.({
    bar,
    barInSection: i,
    section: sec,
    add: (inst, step, steps, pitches, vel) => b.add(inst, bar, step, steps, pitches, vel),
  });
}
