/** Paramètres d'URL (tests automatisés, démonstrations). */
export interface Params {
  /** Le bot joue à la place du joueur. */
  auto: boolean;
  /** Accélération de l'horloge (sans musique si ≠ 1). */
  vitesse: number;
  /** Aucun son. */
  muet: boolean;
  /** Dialogues instantanés. */
  instant: boolean;
}

export function parseParams(search: string): Params {
  const q = new URLSearchParams(search);
  const vitesse = Number(q.get('vitesse') ?? '1');
  return {
    auto: q.get('auto') === '1',
    vitesse: Number.isFinite(vitesse) && vitesse > 0 && vitesse <= 32 ? vitesse : 1,
    muet: q.get('muet') === '1',
    instant: q.get('instant') === '1',
  };
}
