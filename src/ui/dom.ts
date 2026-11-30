type Child = Node | string | null | undefined | false;
type Attrs = Record<string, string | number | boolean | ((e: Event) => void) | undefined>;

/** Fabrique d'éléments DOM typée et concise. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k.replace(/^on/, '').toLowerCase(), v);
    else if (k === 'class') el.className = String(v);
    else if (k === 'style') el.setAttribute('style', String(v));
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

/** Bouton biseauté de l'interface. */
export function button(label: string | Node, onClick: () => void, opts: { primary?: boolean; small?: boolean; id?: string; key?: string; back?: boolean } = {}): HTMLButtonElement {
  const cls = ['btn', opts.primary ? 'primaire' : '', opts.small ? 'petit' : ''].filter(Boolean).join(' ');
  // back : bouton actionné par Échap / bouton B de la manette quand l'écran n'a pas de « Retour »
  return h('button', { class: cls, id: opts.id, 'data-nav': true, 'data-retour': opts.back, onclick: () => onClick() },
    h('span', {}, label, opts.key ? h('span', { class: 'touche' }, opts.key) : null));
}

export const svg = (inner: string, cls = ''): SVGSVGElement => {
  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
  return wrap.firstElementChild as SVGSVGElement;
};

export const ICONS = {
  star: '<path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z"/>',
  lock: '<path fill="currentColor" d="M7 10V7a5 5 0 0110 0v3h1.5v11h-13V10H7zm2 0h6V7a3 3 0 00-6 0v3z"/>',
  pause: '<path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>',
  back: '<path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M15 5l-7 7 7 7"/>',
  note: '<path fill="currentColor" d="M9 18.5a3 3 0 11-2-2.8V4l11-2v13.5a3 3 0 11-2-2.8V6.3L9 7.6z"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="18" r="1.2" fill="currentColor"/>',
};

export function stars(n: number, max = 3): HTMLElement {
  const wrap = h('span', { class: 'etoiles', 'aria-label': `${n} étoile${n > 1 ? 's' : ''} sur ${max}` });
  for (let i = 0; i < max; i++) {
    const s = svg(ICONS.star, `etoile${i < n ? ' on' : ''}`);
    s.style.animationDelay = `${0.7 + i * 0.15}s`;
    wrap.append(s);
  }
  return wrap;
}

export function toast(text: string, ms = 2600): void {
  const t = h('div', { class: 'toast', role: 'status' }, text);
  document.body.append(t);
  setTimeout(() => t.remove(), ms);
}

/** Fait défiler un texte lettre par lettre ; renvoie une fonction pour tout afficher d'un coup. */
export function typewriter(el: HTMLElement, text: string, cps: number, onDone: () => void): () => void {
  let i = 0;
  let timer = 0;
  const finish = () => {
    window.clearInterval(timer);
    el.textContent = text;
    onDone();
  };
  if (cps <= 0) {
    finish();
    return () => undefined;
  }
  timer = window.setInterval(() => {
    i += 1;
    el.textContent = text.slice(0, i);
    if (i >= text.length) finish();
  }, 1000 / cps);
  return finish;
}
