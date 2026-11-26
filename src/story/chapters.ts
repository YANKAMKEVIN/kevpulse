import type { CharacterId } from './cast';
import type { SongId } from '../music/songs';

export interface Line {
  who: CharacterId;
  text: string;
}

export interface Chapter {
  id: SongId;
  number: number;
  district: string;
  boss: CharacterId;
  background: string;
  /** Position du quartier sur la carte (en % de l'image). */
  map: { x: number; y: number };
  before: Line[];
  after: Line[];
  /** Aide affichée pendant le combat (tutoriel). */
  hints?: Array<{ section: number; text: string }>;
}

export const PROLOGUE: Line[] = [
  { who: 'mama', text: "Basse-Lumière ne chante plus, ma grande. Depuis que la Tour s'est mise à sonner minuit, toute la musique de la ville a été mise sous clé." },
  { who: 'kaia', text: "J'ai remarqué. Même les pigeons roucoulent en sourdine." },
  { who: 'mama', text: "Le Métronome a confié chaque quartier à un de ses gardiens. Pour lui reprendre le rythme, il faudra les battre... en mesure." },
  { who: 'kaia', text: 'Mes Pulsars sont chargés. Montre-moi le chemin.' },
  { who: 'mama', text: "D'abord, la leçon. Tu frappes sur le temps, tu pares sur le temps. Bobine va t'aider." },
];

export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'boutique', number: 0, district: 'La Boutique de Mama', boss: 'bobine', background: 'fond_boutique', map: { x: 49, y: 56 },
    before: [
      { who: 'mama', text: 'Les notes OR sont tes coups : frappe-les quand elles touchent la ligne.' },
      { who: 'mama', text: "Les notes ROSES sont les attaques de l'adversaire : pare-les dans le bon couloir, sinon ça pique." },
      { who: 'mama', text: "Une parade PARFAITE déclenche un contre. Et quand ta jauge de FIÈVRE est pleine, appuie sur Espace : dégâts doublés, et plus rien ne t'atteint." },
      { who: 'bobine', text: 'BZZT. MODE. ENTRAÎNEMENT. ACTIVÉ. Soyez gentille avec mes ressorts.' },
    ],
    after: [
      { who: 'mama', text: "Pas mal du tout ! Tu as le groove dans les poings, comme ta mère." },
      { who: 'kaia', text: 'Direction les Docks. Il paraît qu\'un certain Gros Bourdon y garde la basse de toute la ville.' },
    ],
    hints: [
      { section: 1, text: 'Frappe les notes OR au moment où elles touchent la ligne !' },
      { section: 2, text: 'Bobine attaque ! Pare les notes ROSES dans leur couloir.' },
      { section: 3, text: "Chacun son tour : il attaque, tu ripostes. Écoute la musique !" },
      { section: 4, text: 'Jauge de FIÈVRE pleine ? Espace (ou le bouton FIÈVRE) pour tout doubler !' },
    ],
  },
  {
    id: 'docks', number: 1, district: 'Les Docks', boss: 'bourdon', background: 'fond_docks', map: { x: 20, y: 74 },
    before: [
      { who: 'bourdon', text: "Hé, la crevette. Ici, la basse est confisquée. Elle vibre dans MA poitrine, et nulle part ailleurs." },
      { who: 'kaia', text: 'Alors je vais venir la chercher. Couplet par couplet.' },
      { who: 'bourdon', text: 'HA ! Personne ne tient trois mesures contre la Corne de Brume. Écoute bien... et prie.' },
    ],
    after: [
      { who: 'bourdon', text: "Ouf... Mes woofers sont en compote. T'as frappé pile dans le temps, la crevette." },
      { who: 'bourdon', text: "Le Métronome m'avait promis que la ville serait plus calme sans musique. Elle est juste... vide." },
      { who: 'kaia', text: 'Rends la basse aux Docks. Moi, je monte voir la dame de l\'Opéra.' },
    ],
  },
  {
    id: 'opera', number: 2, district: "Le Toit de l'Opéra", boss: 'pizzicato', background: 'fond_opera', map: { x: 24, y: 24 },
    before: [
      { who: 'pizzicato', text: 'Une bagarreuse de rue sur MON toit ? Quel manque absolu de tempo.' },
      { who: 'kaia', text: "J'ai entendu dire que vous croisiez le fer en rythme. Ça tombe bien." },
      { who: 'pizzicato', text: 'En garde, petite. Chaque corde que je pince est une lame. Suivez la partition... si vous savez lire.' },
    ],
    after: [
      { who: 'pizzicato', text: 'Touchée. Avec swing, qui plus est. Je retire le mot « absolu ».' },
      { who: 'pizzicato', text: 'Le Métronome craint une chose : un rythme qu\'il ne contrôle pas. Le DJ du Vortex en a fait son métier.' },
    ],
  },
  {
    id: 'club', number: 3, district: 'Le Club Vortex', boss: 'vortex', background: 'fond_club', map: { x: 76, y: 70 },
    before: [
      { who: 'vortex', text: "YOOO ! La nouvelle star des rues ! Bienvenue au Vortex, ici le drop, c'est moi qui le décide." },
      { who: 'kaia', text: "Ta piste est vide, Vortex. Tu passes des disques pour personne." },
      { who: 'vortex', text: "Le Métronome paie bien, chérie. Mais vas-y, montre-moi ton meilleur pas... avant que je te scratche !" },
    ],
    after: [
      { who: 'vortex', text: 'Wouah. Tu m\'as fait sauter le diamant. Respect.' },
      { who: 'vortex', text: "La Tour, c'est là-haut. Il accélère, tu sais. Plus tu te rapproches, plus le temps s'emballe." },
      { who: 'mama', text: 'Tout Basse-Lumière t\'écoute, ma grande. Va lui faire entendre raison. En rythme.' },
    ],
  },
  {
    id: 'tour', number: 4, district: 'La Tour du Métronome', boss: 'metronome', background: 'fond_tour', map: { x: 54, y: 18 },
    before: [
      { who: 'metronome', text: 'TIC. Une anomalie. TAC. Une variable non autorisée dans ma mesure.' },
      { who: 'kaia', text: "Rends la musique à la ville. Les gens ont besoin de danser, pas d'obéir à ton tic-tac." },
      { who: 'metronome', text: 'La musique est désordre. Le silence est parfait. Je vais accélérer jusqu\'à ce que ton cœur abandonne.' },
      { who: 'kaia', text: 'Mon cœur bat en quatre temps. Essaie de suivre.' },
    ],
    after: [
      { who: 'metronome', text: 'TIC... tac... Mon balancier... il... danse ?' },
      { who: 'metronome', text: "Le désordre... a un rythme. Je n'avais jamais... écouté." },
      { who: 'kaia', text: 'Bienvenue dans la musique, vieille horloge.' },
    ],
  },
];

export const ENDING: string[] = [
  "Ce matin-là, Basse-Lumière s'est réveillée en chantant.",
  'Les grues des Docks battaient la mesure, l\'Opéra a rouvert ses fenêtres, et le Vortex a joué jusqu\'à midi.',
  'Tout en haut de la Tour, un vieux métronome apprend le swing. Il a encore du mal avec les contretemps.',
  'Et quelque part sur un toit, Kaïa Volt monte le son.',
];

export const chapterById = (id: string): Chapter => {
  const c = CHAPTERS.find((x) => x.id === id);
  if (!c) throw new Error(`Chapitre inconnu : ${id}`);
  return c;
};
