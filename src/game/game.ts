import { AudioEngine } from '../audio/engine';
import { Assets, IMAGE_IDS } from '../render/assets';
import { Input, type InputEvents } from '../input/input';
import { SaveStore, MemoryStore, SAVE_KEY, type KeyValueStore } from '../save/storage';
import { mergeSaves } from '../save/merge';
import type { SaveData } from '../save/schema';
import { CHAPTERS as CHAPTER_IDS } from '../story/progress';
import { PROLOGUE, chapterById, type Line } from '../story/chapters';
import { arrange } from '../music/arrange';
import { songById } from '../music/songs';
import type { Difficulty } from '../chart/types';
import type { GameContext, Router } from './context';
import type { Params } from './params';
import { FightScene, type FightOutcome } from './fightScene';
import { h, toast } from '../ui/dom';
import { titleScreen, logo } from '../ui/screens/title';
import { mapScreen } from '../ui/screens/map';
import { dialogueScreen } from '../ui/screens/dialogue';
import { resultsScreen } from '../ui/screens/results';
import { settingsScreen, calibrationScreen } from '../ui/screens/settings';
import { freePlayScreen, endingScreen, creditsScreen } from '../ui/screens/extras';
import type { ActionRetour, EtatRetour } from '../native/retour';
import { isNative } from '../native/natif';
import { swallowNextClick } from '../ui/swallowClick';

const audioUrl = (id: string): string => `assets/audio/${id}.mp3`;

function browserStore(): KeyValueStore {
  try {
    const k = '__kevpulse_test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return new MemoryStore();
  }
}

/** Chef d'orchestre : écrans, sauvegarde, audio et combats. */
export class Game implements GameContext {
  readonly audio = new AudioEngine();
  readonly assets = new Assets();
  readonly input = new Input();
  readonly store: SaveStore;
  readonly go: Router;
  readonly isTouch: boolean;
  private data: SaveData;
  private scene: FightScene | null = null;
  private current: HTMLElement | null = null;
  private padRaf = 0;

  constructor(readonly canvas: HTMLCanvasElement, readonly ui: HTMLElement, readonly params: Params) {
    this.store = new SaveStore(browserStore(), CHAPTER_IDS);
    this.data = this.store.load();
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.applySettings();
    this.go = this.makeRouter();
    this.input.on('nav', (e) => this.navigate(e));
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('storage', this.onStorage);
    window.addEventListener('gamepadconnected', this.startPadLoop);
    if (Input.hasGamepad()) this.startPadLoop();
  }

  /**
   * Manette dans les menus : le combat interroge la manette à chaque image, mais hors combat personne
   * ne le faisait (menus inutilisables à la manette). Boucle lancée seulement quand une manette est
   * branchée, arrêtée quand il n'y en a plus (aucun coût sur téléphone).
   */
  private readonly startPadLoop = (): void => {
    if (!this.padRaf) this.padRaf = requestAnimationFrame(this.padFrame);
  };

  private readonly padFrame = (): void => {
    if (!Input.hasGamepad()) { this.padRaf = 0; return; }
    this.padRaf = requestAnimationFrame(this.padFrame);
    // pendant un combat, c'est la boucle du combat qui interroge la manette
    if (!this.scene) this.input.pollGamepads();
  };

  private applySettings(): void {
    this.audio.musicVolume = this.data.settings.musicVolume;
    this.audio.sfxVolume = this.data.settings.sfxVolume;
    this.audio.applyVolumes();
    document.documentElement.classList.toggle('reduit', this.data.settings.reducedMotion);
  }

  /**
   * Un autre onglet du jeu vient d'enregistrer : on fusionne sa sauvegarde avec la nôtre (aucune
   * progression perdue, d'un côté comme de l'autre) sans réécrire tout de suite, pour éviter le ping-pong.
   */
  private readonly onStorage = (e: StorageEvent): void => {
    if (e.key !== SAVE_KEY || !e.newValue) return;
    const other = this.store.peek();
    if (!other) return;
    this.data = mergeSaves(this.data, other);
    this.applySettings();
    // les écrans qui affichent la progression sont redessinés
    const ecran = this.current?.dataset.ecran;
    if (this.scene) return;
    if (ecran === 'carte') this.show(mapScreen(this));
    else if (ecran === 'libre') this.show(freePlayScreen(this));
  };

  /**
   * Onglet caché : toute la musique s'arrête (menus compris) ; le combat se met lui-même en pause.
   * Au retour, la musique des menus reprend, mais un combat en pause attend « Reprendre ».
   */
  private readonly onVisibility = (): void => {
    if (document.hidden) this.audio.suspend();
    else if (!this.scene?.paused) this.audio.resume();
  };

  get save(): SaveData {
    return this.data;
  }

  /**
   * Modifie et enregistre la sauvegarde. On repart de la version sur disque fusionnée avec la nôtre :
   * un second onglet ouvert ne peut donc pas écraser une progression faite dans le premier.
   */
  update(mutator: (s: SaveData) => SaveData): void {
    const disk = this.store.peek();
    const base = disk ? mergeSaves(this.data, disk) : this.data;
    this.data = { ...mutator(base), updatedAt: Date.now() };
    if (!this.store.save(this.data)) toast('Impossible d\'enregistrer la partie sur cet appareil');
  }

  sfx(id: Parameters<AudioEngine['playSfx']>[0]): void {
    this.audio.playSfx(id);
  }

  show(screen: HTMLElement): void {
    const old = this.current;
    this.current = screen;
    if (old) {
      // le bouton qui vient de servir ne doit pas rester actif pendant la transition (double validation)
      if (old.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      old.classList.add('sort');
      window.setTimeout(() => old.remove(), 220);
    }
    this.ui.append(screen);
    window.setTimeout(() => {
      if (this.current !== screen || screen.contains(document.activeElement)) return;
      (screen.querySelector('[data-nav]:not([disabled])') as HTMLElement | null)?.focus({ preventScroll: true });
    }, 60);
  }

  /** Navigation clavier/manette dans les menus. */
  private navigate({ dir, native }: InputEvents['nav']): void {
    const scope = this.current?.querySelector('.voile') ?? this.current;
    if (!scope) return;
    if (dir === 'back') {
      (scope.querySelector('[aria-label="Retour"], [data-retour]') as HTMLElement | null)?.click();
      return;
    }
    const items = [...scope.querySelectorAll<HTMLElement>('[data-nav]:not([disabled])')].filter((e) => e.offsetParent !== null);
    if (!items.length) return;
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (dir === 'ok') {
      // Entrée : le navigateur clique déjà le bouton ; Espace et manette : c'est à nous de le faire
      if (i >= 0 && !(native && document.activeElement?.tagName === 'BUTTON')) (items[i] as HTMLElement).click();
      return;
    }
    const step = dir === 'down' || dir === 'right' ? 1 : -1;
    const next = items[(i + step + items.length) % items.length] as HTMLElement;
    next.focus();
    this.sfx('uiMove');
  }

  private leaveFight(): void {
    if (this.scene) {
      this.scene.dispose();
      this.scene = null;
    }
  }

  private ensureTitleMusic(): void {
    if (!this.audio.has('club') || this.params.muet) return;
    const t = arrange(songById('club')).tempo;
    this.audio.loop('club', t.time(8), t.time(16));
  }

  private makeRouter(): Router {
    const r: Router = {
      title: () => { this.leaveFight(); this.ensureTitleMusic(); this.show(titleScreen(this)); },
      map: (focus) => {
        this.leaveFight();
        this.ensureTitleMusic();
        if (!this.data.seenIntro) {
          r.dialogue(PROLOGUE, () => { this.update((s) => ({ ...s, seenIntro: true })); r.map(); }, 'fond_boutique');
          return;
        }
        this.show(mapScreen(this, focus));
      },
      dialogue: (lines: Line[], onDone, bg) => this.show(dialogueScreen(this, lines, onDone, bg)),
      fight: (id: string, mode, difficulty: Difficulty) => void this.startFight(id, mode, difficulty),
      results: (o: FightOutcome) => { this.scene = null; this.ensureTitleMusic(); this.show(resultsScreen(this, o)); },
      settings: (back) => this.show(settingsScreen(this, back)),
      calibration: (back) => this.show(calibrationScreen(this, back)),
      freePlay: () => { this.leaveFight(); this.ensureTitleMusic(); this.show(freePlayScreen(this)); },
      ending: () => this.show(endingScreen(this)),
      credits: () => this.show(creditsScreen(this)),
    };
    return r;
  }

  private async startFight(id: string, mode: 'histoire' | 'libre', difficulty: Difficulty): Promise<void> {
    this.leaveFight();
    this.audio.stopLoop();
    const wantsAudio = this.audio.available && !this.params.muet && this.params.vitesse === 1;
    if (wantsAudio && !this.audio.has(id)) {
      const bar = h('i');
      this.show(h('section', { class: 'ecran chargement', 'data-ecran': 'chargement' }, h('div', { class: 'fond-trame' }),
        h('div', { class: 'contenu', style: 'align-items:center;justify-content:center;gap:24px' },
          h('div', { class: 'slogan' }, `Chargement · ${chapterById(id).district}`), h('div', { class: 'barre' }, bar))));
      try {
        const t0 = arrange(songById(id)).tempo.time(0);
        await this.audio.load(id, audioUrl(id), t0, (k) => (bar.style.width = `${Math.round(k * 100)}%`));
      } catch (e) {
        console.warn(e);
        toast('Musique indisponible : combat en silence');
      }
    }
    const scene = FightScene.fromId(this, id, mode, difficulty);
    this.scene = scene;
    this.show(scene.root);
    scene.start();
  }

  /** Démarrage : écran de chargement, illustrations, musique de menu, déverrouillage audio. */
  async boot(): Promise<void> {
    const bar = h('i');
    const call = h('div', { class: 'appel' }, 'Chargement…');
    const screen = h('section', { class: 'ecran chargement', 'data-ecran': 'demarrage' }, h('div', { class: 'fond-trame' }),
      h('div', { class: 'contenu', style: 'align-items:center;justify-content:center;gap:26px;text-align:center' }, logo(), h('div', { class: 'barre' }, bar), call));
    this.show(screen);
    // Une touche pressée pendant le chargement compte : on enchaîne dès que tout est prêt.
    let pressed = false;
    // Doigt (ou bouton de souris) encore appuyé : son clic arrivera au relâchement.
    let held = false;
    let release: (() => void) | null = null;
    const go = (ev: Event) => {
      pressed = true;
      if (ev.type === 'pointerdown') held = true;
      release?.();
    };
    const up = () => (held = false);
    if (!this.params.auto) {
      window.addEventListener('pointerdown', go);
      window.addEventListener('keydown', go);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    }
    await Promise.all([
      document.fonts?.ready ?? Promise.resolve(),
      this.assets.loadAll(IMAGE_IDS, (k) => (bar.style.width = `${Math.round(k * 100)}%`)),
    ]);
    // dans l'appli, le journal natif dit si chaque illustration se décode (vérifié sur le simulateur iOS)
    if (isNative()) console.info(`KEVPULSE illustrations ${this.assets.count}/${IMAGE_IDS.length}`);
    if (this.params.auto) {
      this.go.title();
      this.notifyRestoredSave();
      return;
    }
    call.textContent = this.isTouch ? 'Touche l’écran pour commencer' : 'Appuie sur une touche';
    if (!pressed) await new Promise<void>((resolve) => (release = resolve));
    window.removeEventListener('pointerdown', go);
    window.removeEventListener('keydown', go);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    if (!this.params.muet) {
      this.audio.unlock();
      const t0 = arrange(songById('club')).tempo.time(0);
      void this.audio.load('club', audioUrl('club'), t0).then(() => {
        if (this.current?.dataset.ecran === 'titre' || this.current?.dataset.ecran === 'carte') this.ensureTitleMusic();
      }).catch(() => undefined);
    }
    // Le toucher qui lance le jeu ne doit pas aussi cliquer le bouton du titre qui apparaît sous le doigt
    // (un appui déjà relâché pendant le chargement n'a plus de clic à venir : rien à ignorer).
    if (held) swallowNextClick();
    this.go.title();
    this.notifyRestoredSave();
  }

  /**
   * Prévient le joueur quand la sauvegarde vient de la copie de secours. Affiché à l'arrivée sur
   * l'écran titre (et non pendant le chargement, où le message disparaissait avant d'être vu).
   */
  private notifyRestoredSave(): void {
    if (this.store.lastSource === 'secours') toast('Sauvegarde restaurée depuis la copie de secours');
  }

  /** Écran affiché, pour le bouton retour de l'appli (src/native/retour.ts). */
  etatRetour(): EtatRetour {
    const scope = this.current?.querySelector('.voile') ?? this.current;
    return {
      ecran: this.current?.dataset.ecran ?? null,
      combat: !!this.scene,
      boutonRetour: !!scope?.querySelector('[aria-label="Retour"], [data-retour]'),
    };
  }

  /** Bouton retour de l'appli : Échap (pause en combat, « Retour » dans un menu) ou écran titre. */
  retour(a: Exclude<ActionRetour, 'quitter'>): void {
    if (a === 'echap') this.input.escape();
    else if (a === 'titre') this.go.title();
  }

  /** Appli en arrière-plan : combat en pause, son coupé (comme un onglet caché). */
  veille(cachee: boolean): void {
    if (cachee) {
      this.scene?.pause();
      this.audio.suspend();
    } else if (!this.scene?.paused) this.audio.resume();
  }

  /** Accès de test (Playwright) en lecture seule. */
  debug(): Record<string, unknown> {
    return {
      ecran: this.current?.dataset.ecran ?? null,
      sauvegarde: this.data,
      combat: this.scene?.debugState() ?? null,
    };
  }
}
