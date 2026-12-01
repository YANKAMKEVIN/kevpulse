import type { GameContext } from './context';
import type { Difficulty, Lane } from '../chart/types';
import { arrange, type ArrangedSong } from '../music/arrange';
import { songById } from '../music/songs';
import { generateChart } from '../chart/generator';
import { Fight, type FightStats, type LossReason } from '../fight/fight';
import { BOTS, planBot, type BotAction } from '../fight/bot';
import { VirtualClock, type SongClock } from '../audio/clock';
import { FightRenderer } from '../render/fightRenderer';
import type { FightView, HeroPose } from '../render/view';
import { PALETTE } from '../render/palette';
import { CAST } from '../story/cast';
import { chapterById, type Chapter } from '../story/chapters';
import { h, button, svg, ICONS } from '../ui/dom';
import type { Judgement } from '../fight/judge';
import { PORTRAIT_QUERY } from '../ui/portrait';
import { GuideOverlay } from '../ui/guideOverlay';
import { guidedStart, guideLane, guideNow } from '../fight/guide';
import { isGuidedTutorial } from '../story/onboarding';

export interface FightOutcome {
  chapter: Chapter;
  mode: 'histoire' | 'libre';
  difficulty: Difficulty;
  won: boolean;
  reason?: LossReason;
  stats: FightStats;
}

const JUDGE_LABEL: Record<Judgement, [string, string]> = {
  parfait: ['PARFAIT', PALETTE.gold],
  super: ['SUPER', PALETTE.turquoise],
  bien: ['BIEN', '#b9a9ff'],
  rate: ['RATÉ', '#ff8a9e'],
};

const songCache = new Map<string, ArrangedSong>();
const arrangedFor = (id: string): ArrangedSong => {
  let s = songCache.get(id);
  if (!s) { s = arrange(songById(id)); songCache.set(id, s); }
  return s;
};

/** Un combat en cours : relie horloge, entrées, logique, rendu et sons. */
export class FightScene {
  private readonly song: ArrangedSong;
  private readonly fight: Fight;
  private readonly view: FightView;
  private readonly renderer: FightRenderer;
  private clock: SongClock | null = null;
  private raf = 0;
  private lastFrame = 0;
  private bot: BotAction[] = [];
  private botIndex = 0;
  private ended = false;
  private disposers: Array<() => void> = [];
  private overlay: HTMLElement | null = null;
  private feverBtn: HTMLButtonElement | null = null;
  /** Main fantôme du premier geste (null une fois le premier coup réussi). */
  private guide: GuideOverlay | null = null;
  /** Combat lancé téléphone debout : il démarrera seul quand le téléphone sera tourné. */
  private waitTurn = false;
  readonly root: HTMLElement;

  constructor(private readonly ctx: GameContext, private readonly chapter: Chapter, private readonly mode: 'histoire' | 'libre', private readonly difficulty: Difficulty) {
    this.song = arrangedFor(chapter.id);
    const chart = generateChart(this.song, difficulty);
    this.fight = new Fight(chart, this.song.tempo);
    const settings = ctx.save.settings;
    this.renderer = new FightRenderer(ctx.canvas, ctx.assets, settings.highContrast);
    this.view = {
      t: 0, dt: 0, fight: this.fight, tempo: this.song.tempo, scrollTime: settings.scrollTime,
      hero: CAST.kaia, boss: CAST[chapter.boss], background: chapter.background,
      heroPose: 'garde', heroPoseAt: -10, bossHitAt: -10, playerHitAt: -10, parryAt: -10,
      laneHeld: [false, false, false, false], laneFlash: [-10, -10, -10, -10],
      laneFlashColor: [PALETTE.gold, PALETTE.gold, PALETTE.gold, PALETTE.gold],
      popup: null, banner: null, hint: null, shake: 0,
      reducedMotion: settings.reducedMotion, highContrast: settings.highContrast, showKeys: settings.showKeys,
      touch: ctx.isTouch, koAt: -1, feverReadyAt: 0, lastJudgement: null,
    };
    if (ctx.params.auto) this.bot = planBot(chart, BOTS.parfait, 1);
    this.root = this.buildDom();
    this.wireFight();
  }

  static fromId(ctx: GameContext, id: string, mode: 'histoire' | 'libre', difficulty: Difficulty): FightScene {
    return new FightScene(ctx, chapterById(id), mode, difficulty);
  }

  private buildDom(): HTMLElement {
    const circles = [0, 1, 2, 3].map((i) => h('div', { class: 'guide', style: `left:${i * 25}%` }, h('i')));
    const zone = h('div', { class: 'zone-tactile', 'aria-hidden': 'true' }, ...circles);
    if (!this.ctx.save.guideDone) this.guide = new GuideOverlay(circles, this.ctx.isTouch);
    this.feverBtn = h('button', { class: 'btn-fievre', onclick: () => this.tryFever() }, 'FIÈVRE !');
    const pause = h('button', { class: 'btn-icone pause', 'aria-label': 'Pause', onclick: () => this.pause() }, svg(ICONS.pause));
    const rotate = h('div', { class: 'tourner' }, svg(ICONS.phone), 'Tourne ton téléphone pour combattre');
    const root = h('div', { class: `combat-ui${this.ctx.isTouch ? ' tactile' : ''}`, 'data-ecran': 'combat' }, zone, this.guide?.root ?? null, this.feverBtn, pause, rotate);
    this.ctx.input.bindTouch(zone);
    return root;
  }

  private wireFight(): void {
    const f = this.fight;
    const v = this.view;
    const off = [
      f.on('judge', ({ note, result, dt, time }) => {
        const [label, color] = JUDGE_LABEL[result];
        const sub = result === 'parfait' || result === 'rate' ? undefined : dt < 0 ? 'TÔT' : 'TARD';
        v.popup = { text: note.kind === 'guard' && result === 'parfait' ? 'CONTRE !' : label, color, born: time, ...(sub ? { sub } : {}) };
        v.lastJudgement = result;
        if (result !== 'rate' && this.guide) this.guideDone();
        if (result === 'rate') {
          if (note.kind === 'guard' && !f.feverActiveAt(time)) {
            this.pose('touchee', time);
            v.playerHitAt = time;
            v.shake = 0.8;
            this.ctx.sfx('blessure');
          } else this.ctx.audio.playSfx('rate', 0.6);
          return;
        }
        v.laneFlash[note.lane] = time;
        if (note.kind === 'guard') {
          v.laneFlashColor[note.lane] = PALETTE.turquoise;
          v.parryAt = time;
          this.pose('parade', time);
          this.renderer.burstAtLane(note.lane, PALETTE.turquoise, result === 'parfait');
          this.ctx.sfx(result === 'parfait' ? 'contre' : 'parade');
        } else {
          v.laneFlashColor[note.lane] = result === 'parfait' ? PALETTE.gold : PALETTE.white;
          this.pose('frappe', time);
          this.renderer.burstAtLane(note.lane, PALETTE.gold, result === 'parfait');
          this.renderer.burstAt(1040, 420, result === 'parfait' ? 10 : 5, PALETTE.gold);
          this.ctx.sfx(result === 'parfait' ? 'frappeParfaite' : 'frappe');
        }
      }),
      f.on('damage', ({ target, time, source }) => {
        if (target === 'boss') {
          v.bossHitAt = time;
          if (source === 'hold') this.renderer.burstAt(1040, 380, 6, PALETTE.gold, 'note');
        }
      }),
      f.on('feverReady', ({ time }) => {
        v.feverReadyAt = time;
        this.feverBtn?.classList.add('pret');
        this.ctx.audio.playSfx('uiOk', 0.8);
      }),
      f.on('feverStart', ({ time }) => {
        v.feverReadyAt = time;
        this.feverBtn?.classList.remove('pret');
        v.banner = { text: 'FIÈVRE !', sub: 'Dégâts ×2 · Invincible', color: PALETTE.gold, born: time };
        v.shake = 0.5;
        this.ctx.sfx('fievre');
        this.renderer.burstAt(230, 400, 30, PALETTE.gold, 'note');
      }),
      f.on('phase', ({ phase, time }) => {
        v.banner = { text: phase === 2 ? 'ÇA CHAUFFE !' : 'DERNIER COUPLET !', sub: `${v.boss.name} passe à la vitesse supérieure`, color: PALETTE.magenta, born: time };
      }),
      f.on('holdBreak', () => this.ctx.audio.playSfx('rate', 0.4)),
      f.on('end', ({ status, reason, time }) => this.onEnd(status === 'won', reason, time)),
    ];
    this.disposers.push(...off);
    const input = this.ctx.input;
    this.disposers.push(
      input.on('press', ({ lane, perf }) => this.press(lane, perf)),
      input.on('release', ({ lane, perf }) => this.release(lane, perf)),
      input.on('fever', () => this.tryFever()),
      input.on('pause', () => (this.clock?.paused ? this.resume() : this.pause())),
    );
    const onVis = () => { if (document.hidden) this.pause(); };
    document.addEventListener('visibilitychange', onVis);
    this.disposers.push(() => document.removeEventListener('visibilitychange', onVis));
    // Téléphone tenu debout : « Tourne ton téléphone » couvre le combat, qui doit donc attendre
    // (avant, la musique et les notes continuaient derrière et le joueur encaissait sans rien voir).
    if (typeof matchMedia === 'function') {
      const portrait = matchMedia(PORTRAIT_QUERY);
      const onTurn = () => {
        if (portrait.matches) this.pause();
        // lancé debout, rien n'a encore défilé : il démarre dès que le téléphone est tourné
        else if (this.waitTurn) this.resume();
      };
      portrait.addEventListener?.('change', onTurn);
      this.disposers.push(() => portrait.removeEventListener?.('change', onTurn));
    }
    const onResize = () => this.renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
    window.addEventListener('resize', onResize);
    this.disposers.push(() => window.removeEventListener('resize', onResize));
    onResize();
  }

  /** Premier coup réussi : la main s'efface et ne reviendra plus (drapeau de la sauvegarde). */
  private guideDone(): void {
    this.guide?.finish();
    this.guide = null;
    this.ctx.update((s) => ({ ...s, guideDone: true }));
  }

  private pose(p: HeroPose, t: number): void {
    if (this.view.heroPose === 'touchee' && t - this.view.heroPoseAt < 0.2 && p !== 'touchee') return;
    this.view.heroPose = p;
    this.view.heroPoseAt = t;
  }

  private songTime(perf: number): number {
    return this.clock ? this.clock.fromPerf(perf) : 0;
  }

  private press(lane: Lane, perf: number): void {
    if (!this.clock || this.clock.paused || this.ended) return;
    this.view.laneHeld[lane] = true;
    this.fight.press(lane, this.songTime(perf));
  }

  private release(lane: Lane, perf: number): void {
    this.view.laneHeld[lane] = false;
    if (!this.clock || this.ended) return;
    this.fight.release(lane, this.songTime(perf));
  }

  private tryFever(): void {
    if (!this.clock || this.clock.paused) return;
    this.fight.activateFever(this.clock.now());
  }

  /** Lance la musique (ou l'horloge virtuelle) et la boucle d'affichage. */
  start(): void {
    const p = this.ctx.params;
    this.ctx.input.enabled = true;
    document.body.classList.add('en-combat');
    const useAudio = this.ctx.audio.available && !p.muet && p.vitesse === 1 && this.ctx.audio.has(this.chapter.id);
    // La leçon guidée saute l'introduction musicale : la première note arrive en quelques secondes.
    const guided = isGuidedTutorial(this.chapter.id, this.mode, this.ctx.save.guideDone);
    const from = guidedStart(this.fight.chart.notes[0]?.time ?? 0, !guided);
    this.clock = useAudio ? this.ctx.audio.play(this.chapter.id, from, this.ctx.save.settings.offsetMs) : null;
    if (!this.clock) this.clock = new VirtualClock(from, p.vitesse);
    this.view.banner = { text: this.view.boss.name.toUpperCase(), sub: this.view.boss.title, color: this.view.boss.color, born: from + 0.15 };
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    // Lancé onglet caché (chargement de la musique terminé en arrière-plan) ou téléphone debout :
    // le combat démarre en pause au lieu de défiler sans personne pour jouer.
    const upright = typeof matchMedia === 'function' && matchMedia(PORTRAIT_QUERY).matches;
    if (document.hidden || upright) this.pause();
    this.waitTurn = upright && !document.hidden;
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const clock = this.clock;
    if (!clock) return;
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.ctx.input.pollGamepads();
    const t = clock.now();
    if (!clock.paused) {
      this.runBot(t);
      this.fight.update(t);
    }
    const v = this.view;
    v.dt = clock.paused ? 0 : dt;
    v.t = t;
    v.shake = Math.max(0, v.shake - dt * 3);
    v.hint = this.hintAt(t);
    if (this.guide) this.guide.update(guideLane(this.fight.notes, t, false), guideNow(this.fight.notes, t, false));
    const first = this.fight.chart.notes[0]?.time ?? this.song.tempo.time(0);
    this.renderer.render(v, first);
  };

  private runBot(t: number): void {
    while (this.botIndex < this.bot.length) {
      const a = this.bot[this.botIndex] as BotAction;
      if (a.time > t) break;
      this.botIndex++;
      if (a.type === 'press') { this.view.laneHeld[a.lane] = true; this.fight.press(a.lane, a.time); }
      else if (a.type === 'release') { this.view.laneHeld[a.lane] = false; this.fight.release(a.lane, a.time); }
    }
    if (this.bot.length && this.fight.fever >= 1) this.fight.activateFever(t);
  }

  private hintAt(t: number): string | null {
    const hints = this.chapter.hints;
    if (!hints) return null;
    const bar = this.song.tempo.beatAt(t) / 4;
    for (const hint of hints) {
      const start = this.song.sectionStarts[hint.section] ?? Infinity;
      const end = this.song.sectionStarts[hint.section + 1] ?? Infinity;
      if (bar >= start - 1 && bar < Math.min(end - 1, start + 6)) return hint.text;
    }
    return null;
  }

  private onEnd(won: boolean, reason: LossReason | undefined, time: number): void {
    if (this.ended) return;
    this.ended = true;
    this.ctx.input.enabled = false;
    const v = this.view;
    if (won) {
      v.koAt = time;
      v.shake = 1;
      v.banner = { text: 'K.-O. !', sub: `${v.boss.name} est à terre`, color: PALETTE.gold, born: time };
      this.pose('victoire', time);
      this.ctx.sfx('ko');
      this.ctx.audio.sweep(380, 1.6);
      this.renderer.burstAt(1060, 420, 60, PALETTE.gold, 'note');
      this.renderer.burstAt(1060, 420, 40, PALETTE.magenta);
    } else {
      v.banner = { text: reason === 'ko' ? 'K.-O. !' : 'TEMPS ÉCOULÉ', sub: reason === 'ko' ? 'Kaïa est à terre' : `${v.boss.name} tient encore debout`, color: PALETTE.danger, born: time };
      this.ctx.audio.sweep(200, 1.2);
    }
    const wait = (this.ctx.params.vitesse > 1 ? 600 : 2600);
    window.setTimeout(() => {
      const outcome: FightOutcome = { chapter: this.chapter, mode: this.mode, difficulty: this.difficulty, won, stats: this.fight.stats(), ...(reason ? { reason } : {}) };
      this.dispose();
      this.ctx.go.results(outcome);
    }, wait);
  }

  /** Combat en pause (menu ouvert ou onglet caché). */
  get paused(): boolean {
    return this.clock?.paused ?? false;
  }

  pause(): void {
    if (!this.clock || this.clock.paused || this.ended) return;
    this.clock.pause();
    this.ctx.input.enabled = false;
    for (let l = 0; l < 4; l++) this.view.laneHeld[l] = false;
    this.overlay = h('div', { class: 'voile', 'data-ecran': 'pause' },
      h('div', { class: 'panneau' },
        h('h2', {}, 'Pause'),
        button('Reprendre', () => this.resume(), { primary: true, id: 'reprendre', back: true }),
        button('Recommencer', () => { this.dispose(); this.ctx.go.fight(this.chapter.id, this.mode, this.difficulty); }),
        button('Abandonner', () => { this.dispose(); if (this.mode === 'libre') this.ctx.go.freePlay(); else this.ctx.go.map(this.chapter.id); }),
      ));
    this.root.append(this.overlay);
    (this.overlay.querySelector('#reprendre') as HTMLElement | null)?.focus();
  }

  resume(): void {
    this.waitTurn = false;
    if (!this.clock?.paused) return;
    this.overlay?.remove();
    this.overlay = null;
    this.ctx.input.enabled = true;
    this.clock.resume();
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.ctx.audio.stop();
    this.ctx.input.enabled = false;
    document.body.classList.remove('en-combat');
    for (const d of this.disposers) d();
    this.disposers = [];
    this.renderer.particles.clear();
    const g = this.ctx.canvas.getContext('2d');
    g?.setTransform(1, 0, 0, 1, 0, 0);
    g?.clearRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height);
  }

  /** État exposé aux tests de bout en bout. */
  debugState(): Record<string, unknown> {
    const t = this.clock?.now() ?? 0;
    const next = this.fight.notes.find((s) => s.result === null && s.note.time > t + 0.05);
    const st = this.fight.stats();
    return {
      t, boss: this.fight.bossHp, joueur: this.fight.playerHp, combo: this.fight.combo, statut: this.fight.status, notes: this.fight.notes.length,
      pause: this.paused, touchees: st.parfait + st.super + st.bien, ratees: st.rate,
      prochaine: next ? { t: next.note.time, couloir: next.note.lane, type: next.note.kind } : null,
    };
  }
}
