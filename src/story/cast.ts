export type CharacterId = 'kaia' | 'mama' | 'bobine' | 'bourdon' | 'pizzicato' | 'vortex' | 'metronome';

export interface Character {
  id: CharacterId;
  name: string;
  title: string;
  /** Couleur d'accent de l'interface pour ce personnage. */
  color: string;
  portrait: string;
  sprite: string;
}

export const CAST: Record<CharacterId, Character> = {
  kaia: { id: 'kaia', name: 'Kaïa Volt', title: 'Bagarreuse de rue', color: '#2af5d2', portrait: 'portrait_kaia', sprite: 'kaia_garde' },
  mama: { id: 'mama', name: 'Mama Groove', title: 'Disquaire légendaire', color: '#ffc94a', portrait: 'portrait_mama', sprite: 'portrait_mama' },
  bobine: { id: 'bobine', name: 'Bobine', title: "Mannequin d'entraînement", color: '#ff8a3d', portrait: 'boss_mannequin', sprite: 'boss_mannequin' },
  bourdon: { id: 'bourdon', name: 'Gros Bourdon', title: 'Le Colosse des Docks', color: '#2af5d2', portrait: 'portrait_bourdon', sprite: 'boss_bourdon' },
  pizzicato: { id: 'pizzicato', name: 'Lady Pizzicato', title: "La Lame de l'Opéra", color: '#ff3d8b', portrait: 'portrait_pizzicato', sprite: 'boss_pizzicato' },
  vortex: { id: 'vortex', name: 'DJ Vortex', title: 'Le Tourbillon des Platines', color: '#b26bff', portrait: 'portrait_vortex', sprite: 'boss_vortex' },
  metronome: { id: 'metronome', name: 'Le Métronome', title: 'Le Maître du Silence', color: '#ffe9b0', portrait: 'portrait_metronome', sprite: 'boss_metronome' },
};
