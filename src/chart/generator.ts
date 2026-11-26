import type { ArrangedSong } from '../music/arrange';
import type { Cue, NoteEvent } from '../music/song';
import type { Chart, ChartNote, Difficulty, Lane } from './types';

interface Rules {
  /** Pas de grille autorisés (multiple de 1/16). */
  grid: number;
  minGap: number;
  holdSteps: number;
  chords: boolean;
}

export const RULES: Record<Difficulty, Rules> = {
  facile: { grid: 4, minGap: 0.4, holdSteps: 8, chords: false },
  normal: { grid: 2, minGap: 0.19, holdSteps: 6, chords: false },
  expert: { grid: 1, minGap: 0.1, holdSteps: 6, chords: true },
};

/** Suit le contour mélodique pour choisir un couloir : la main « monte » quand la mélodie monte. */
class LanePicker {
  private lane = 1;
  private pitch: number | null = null;
  next(p: number): Lane {
    if (this.pitch !== null) {
      const d = p - this.pitch;
      const step = d === 0 ? 0 : Math.abs(d) >= 5 ? 2 : 1;
      let l = this.lane + Math.sign(d) * step;
      if (l > 3) l = 3 - (l - 3);
      if (l < 0) l = -l;
      this.lane = Math.max(0, Math.min(3, l));
    }
    this.pitch = p;
    return this.lane as Lane;
  }
}

/** Construit la partition jouable à partir des notes balisées de la musique. */
export function generateChart(song: ArrangedSong, difficulty: Difficulty): Chart {
  const rules = RULES[difficulty];
  const cued = song.events.filter((e): e is NoteEvent & { cue: Cue } => e.cue !== undefined);
  const pickers: Record<Cue, LanePicker> = { hero: new LanePicker(), boss: new LanePicker() };
  const notes: ChartNote[] = [];
  let lastTime = -Infinity;
  let id = 0;

  for (const ev of cued) {
    if (ev.step % rules.grid !== 0) continue;
    if (ev.time - lastTime < rules.minGap - 1e-6) continue;
    const top = Math.max(...ev.pitches);
    const lane = pickers[ev.cue].next(top);
    const isHold = ev.cue === 'hero' && ev.steps >= rules.holdSteps;
    const note: ChartNote = { id: id++, time: ev.time, lane, kind: ev.cue === 'boss' ? 'guard' : isHold ? 'hold' : 'strike' };
    if (isHold) note.end = ev.time + ev.dur * 0.85;
    notes.push(note);
    if (rules.chords && ev.pitches.length >= 2 && ev.cue === 'boss') {
      const mirror = (3 - lane) as Lane;
      if (mirror !== lane) notes.push({ id: id++, time: ev.time, lane: mirror, kind: 'guard' });
    }
    lastTime = ev.time;
  }

  // Une tenue libère la main avant la note suivante ; trop courte, elle redevient une frappe.
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i] as ChartNote;
    if (n.kind !== 'hold' || n.end === undefined) continue;
    const next = notes.slice(i + 1).find((m) => m.time > n.time);
    if (next && n.end > next.time - 0.12) n.end = next.time - 0.12;
    if (n.end - n.time < 0.3) {
      n.kind = 'strike';
      delete n.end;
    }
  }
  const climaxIndex = song.def.sections.map((x) => x.role).lastIndexOf('climax');
  const koBar = climaxIndex >= 0 ? (song.sectionStarts[climaxIndex] as number) : Math.floor(song.totalBars * 0.75);
  return { songId: song.def.id, difficulty, notes, duration: song.tempo.duration, koFrom: song.tempo.time(koBar) };
}
