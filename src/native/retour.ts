/** Bouton retour d'Android (et glisser du bord gauche sur iOS) : ce qu'il fait selon l'écran (logique pure, testée). */
export type ActionRetour = 'quitter' | 'echap' | 'titre' | 'rien';

export interface EtatRetour {
  /** Écran affiché (data-ecran) : 'demarrage', 'chargement', 'titre', 'carte', 'combat', 'resultats'… */
  ecran: string | null;
  /** Un combat est en cours (en jeu ou en pause). */
  combat: boolean;
  /** L'écran (ou sa fenêtre) a un bouton « Retour ». */
  boutonRetour: boolean;
}

/**
 * En combat, comme Échap : pause, puis reprise. Dans un menu, comme Échap : son bouton « Retour ».
 * Un écran sans bouton « Retour » (résultats, fin, crédits) ramène au titre ; pendant un chargement
 * rien ne se passe. Seul l'écran titre ferme l'appli.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.combat) return 'echap';
  if (e.ecran === 'demarrage' || e.ecran === 'chargement' || e.ecran === null) return 'rien';
  if (e.ecran === 'titre') return 'quitter';
  return e.boutonRetour ? 'echap' : 'titre';
}
