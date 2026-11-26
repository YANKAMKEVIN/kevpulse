import type { GameContext } from '../../game/context';
import { h, button, svg, ICONS, toast } from '../dom';
import type { Settings } from '../../save/schema';
import { difficultyPicker } from './map';

function slider(label: string, value: number, min: number, max: number, step: number, fmt: (v: number) => string, onInput: (v: number) => void): HTMLElement {
  const out = h('output', {}, fmt(value));
  const input = h('input', { type: 'range', min, max, step, value, 'aria-label': label, 'data-nav': true });
  input.addEventListener('input', () => { const v = Number(input.value); out.textContent = fmt(v); onInput(v); });
  return h('label', { class: 'ligne' }, h('span', {}, label), input, out);
}

function toggle(label: string, on: boolean, onChange: (v: boolean) => void): HTMLElement {
  const b = h('button', { class: 'interrupteur', role: 'switch', 'aria-checked': String(on), 'aria-label': label, 'data-nav': true });
  b.addEventListener('click', () => {
    const v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(v));
    onChange(v);
  });
  return h('div', { class: 'ligne' }, h('span', {}, label), b);
}

export function settingsScreen(ctx: GameContext, back: () => void): HTMLElement {
  const set = (patch: Partial<Settings>) => {
    ctx.update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
    ctx.audio.musicVolume = ctx.save.settings.musicVolume;
    ctx.audio.sfxVolume = ctx.save.settings.sfxVolume;
    ctx.audio.applyVolumes();
    document.documentElement.classList.toggle('reduit', ctx.save.settings.reducedMotion);
  };
  const st = ctx.save.settings;
  const pct = (v: number) => `${Math.round(v * 100)} %`;
  const reset = () => {
    if (!window.confirm('Effacer toute la progression ? Cette action est définitive.')) return;
    ctx.update(() => ({ ...ctx.save, cleared: [], records: {}, seenIntro: false, seenEnding: false, playSeconds: 0 }));
    toast('Progression effacée');
  };
  const goBack = () => { ctx.sfx('uiBack'); back(); };
  return h('section', { class: 'ecran reglages', 'data-ecran': 'reglages' },
    h('div', { class: 'fond-trame' }),
    h('div', { class: 'contenu' },
      h('header', { class: 'entete' }, h('button', { class: 'btn-icone', 'aria-label': 'Retour', 'data-nav': true, onclick: goBack }, svg(ICONS.back)), h('h2', {}, 'Réglages')),
      h('div', { class: 'grille-reglages' },
        h('div', { class: 'carte-reglage' }, h('h3', {}, 'Son'),
          slider('Musique', st.musicVolume, 0, 1, 0.05, pct, (v) => set({ musicVolume: v })),
          slider('Bruitages', st.sfxVolume, 0, 1, 0.05, pct, (v) => { set({ sfxVolume: v }); ctx.sfx('frappe'); })),
        h('div', { class: 'carte-reglage' }, h('h3', {}, 'Rythme'),
          h('div', { class: 'ligne' }, h('span', {}, 'Difficulté'), difficultyPicker(ctx)),
          slider('Vitesse des notes', 2.6 - st.scrollTime, 0.2, 1.9, 0.1, (v) => `×${(1.4 / (2.6 - v)).toFixed(1).replace('.', ',')}`, (v) => set({ scrollTime: Math.round((2.6 - v) * 10) / 10 })),
          slider('Décalage audio', st.offsetMs, -300, 300, 5, (v) => `${v > 0 ? '+' : ''}${v} ms`, (v) => set({ offsetMs: v })),
          h('p', { class: 'note-reglage' }, 'Casque Bluetooth ? Lance la calibration pour caler les notes sur ce que tu entends.'),
          button('Calibrer', () => ctx.go.calibration(() => ctx.go.settings(back)), { small: true, id: 'calibrer' })),
        h('div', { class: 'carte-reglage' }, h('h3', {}, 'Confort'),
          toggle('Mouvements réduits', st.reducedMotion, (v) => set({ reducedMotion: v })),
          toggle('Contraste élevé', st.highContrast, (v) => set({ highContrast: v })),
          toggle('Afficher les touches', st.showKeys, (v) => set({ showKeys: v })),
          h('p', { class: 'note-reglage' }, 'Touches : D F J K ou les flèches. Espace : Fièvre. Échap : pause.')),
        h('div', { class: 'carte-reglage' }, h('h3', {}, 'Sauvegarde'),
          h('p', { class: 'note-reglage' }, 'Ta progression est enregistrée automatiquement sur cet appareil, avec une copie de secours.'),
          button('Effacer la progression', reset, { small: true, id: 'effacer' })))));
}

/** Calibration : 8 frappes sur un métronome, on mesure le retard moyen. */
export function calibrationScreen(ctx: GameContext, back: () => void): HTMLElement {
  const bpm = 100;
  const beat = 60 / bpm;
  const cible = h('button', { class: 'cible', 'aria-label': 'Frappe ici en rythme', 'data-nav': true }, '•');
  const mesure = h('div', { class: 'mesure' }, '— ms');
  const info = h('p', {}, 'Écoute les clics et frappe la cible (ou n\'importe quelle touche) pile sur chaque temps. 8 frappes suffisent.');
  const taps: number[] = [];
  let start = 0;
  let timer = 0;
  const audio = ctx.audio;
  const begin = () => {
    if (!audio.available) { info.textContent = 'Le son est indisponible sur cet appareil.'; return; }
    // un clic planifié au temps de contexte c est entendu quand heardTime() vaut c
    start = (audio.ctx?.currentTime ?? 0) + 0.6;
    for (let i = 0; i < 16; i++) audio.scheduleClick(start + i * beat, i % 4 === 0);
    timer = window.setInterval(() => {
      const ph = ((audio.heardTime() - start) / beat) % 1;
      cible.classList.toggle('bat', ph >= 0 && ph < 0.15);
    }, 16);
  };
  const tap = (perf: number) => {
    if (!start) return;
    const heard = audio.heardTime() - (performance.now() - perf) / 1000;
    const k = Math.round((heard - start) / beat);
    if (k < 0 || k > 15) return;
    taps.push(heard - (start + k * beat));
    const avg = taps.reduce((a, b) => a + b, 0) / taps.length;
    const ms = Math.round(avg * 1000);
    mesure.textContent = `${ms > 0 ? '+' : ''}${ms} ms`;
    if (taps.length >= 8) {
      window.clearInterval(timer);
      ctx.update((s) => ({ ...s, settings: { ...s.settings, offsetMs: Math.max(-300, Math.min(300, ms)) } }));
      info.textContent = `Calibration enregistrée : ${ms > 0 ? '+' : ''}${ms} ms.`;
      toast('Calibration enregistrée');
    }
  };
  cible.addEventListener('pointerdown', (e) => tap(e.timeStamp));
  const onKey = (e: KeyboardEvent) => { if (!e.repeat && e.code !== 'Escape') tap(e.timeStamp); };
  window.addEventListener('keydown', onKey);
  const leave = () => { window.clearInterval(timer); window.removeEventListener('keydown', onKey); back(); };
  queueMicrotask(begin);
  return h('section', { class: 'ecran calibration', 'data-ecran': 'calibration' },
    h('div', { class: 'fond-trame' }),
    h('div', { class: 'contenu' }, h('h2', { class: 'logo', style: 'font-size:56px' }, 'Calibration'), info, cible, mesure,
      h('div', { style: 'display:flex;gap:12px' }, button('Recommencer', () => { taps.length = 0; window.clearInterval(timer); begin(); }, { small: true }), button('Terminé', leave, { primary: true, small: true, id: 'termine' }))));
}
