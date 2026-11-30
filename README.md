# KEVPULSE

**Jeu de combat rythmique original : chaque coup tombe sur le temps de la musique.**

Basse-Lumière, ville portuaire néon, a perdu sa musique : le Métronome l'a confisquée et confié chaque quartier à un gardien. Kaïa Volt, bagarreuse de rue aux gants-enceintes, va les affronter un par un… en mesure.

## Jouer

| Action | Clavier | Manette | Tactile |
|---|---|---|---|
| Couloirs 1 à 4 | `D` `F` `J` `K` (ou les flèches) | croix ou boutons de façade | 4 bandes verticales de l'écran |
| Fièvre | `Espace` | gâchettes | bouton FIÈVRE |
| Pause | `Échap` ou `P` | Start | bouton pause |
| Menus | flèches, `Entrée` ou `Espace`, `Échap` pour revenir | croix, A pour valider, B pour revenir | toucher |

- **Notes OR** : tes coups. Frappe-les sur la ligne pour blesser le boss.
- **Notes ROSES** (chevron) : les attaques du boss. Pare-les dans leur couloir, sinon tu encaisses. Une parade *parfaite* déclenche un contre.
- **Tenues** : garde la touche enfoncée jusqu'au bout.
- **Fièvre** : la jauge se remplit avec les *parfait*. Pleine, déclenche-la : dégâts ×2, invincibilité et soin pendant 16 temps.
- Le boss ne tombe jamais avant l'apothéose du morceau : le coup de grâce tombe toujours dans le final.

## Les combats

| Chapitre | Gardien | Morceau | Genre |
|---|---|---|---|
| 0 · La Boutique de Mama | Bobine (tutoriel) | Leçon de Groove | Funk boom-bap · 92 BPM |
| 1 · Les Docks | Gros Bourdon | Basse Marée | Trap portuaire · 96 BPM |
| 2 · Le Toit de l'Opéra | Lady Pizzicato | Pizzicato Furioso | Électro-swing · 124 BPM |
| 3 · Le Club Vortex | DJ Vortex | Vortex 128 | House électrique · 128 BPM |
| 4 · La Tour du Métronome | Le Métronome | Mécanique du Silence | Drum & bass · 140 → 166 BPM |

Trois difficultés (Facile, Normal, Expert), rang S à D, trois étoiles par morceau, mode Combat libre.

## Comment c'est fait

La musique **et** les partitions sortent de la même source : chaque morceau est écrit en code (`src/music/songs/`), arrangé en notes (`arrange.ts`), puis :

- rendu en audio par un synthétiseur maison (`src/synth/`, `npm run music`) : batterie, basses, nappes, cordes pincées Karplus-Strong, cloches FM, réverbération, delay, sidechain ;
- transformé en partition jouable (`src/chart/generator.ts`) : les phrases du héros deviennent des frappes, celles du boss des attaques à parer, en appel-réponse. Le couloir suit le contour mélodique.

Résultat : chaque note tombe exactement sur la musique, sans aucun calage manuel. Au chargement, le jeu mesure le silence ajouté par le décodeur MP3 et le compense.

```
src/
  core/      RNG déterministe, émetteur typé, maths
  music/     théorie, carte de tempo (changements de BPM, swing), arrangeur, 5 morceaux
  synth/     DSP pur (filtres, oscillateurs, réverb), instruments, mixage hors ligne
  chart/     génération et validation des partitions
  fight/     jugement, combat (logique pure), équilibrage, bots, simulation
  save/      schéma versionné, migrations, stockage avec somme de contrôle et copie de secours
  story/     personnages, chapitres, progression
  audio/     moteur Web Audio, horloge précise, bruitages synthétisés
  input/     clavier, tactile multipoint, manettes
  render/    rendu canvas du combat (piste en perspective, combattants, HUD, particules)
  ui/        écrans DOM (titre, carte, dialogues, résultats, réglages, calibration…)
  game/      orchestration des écrans et de la scène de combat
```

## Qualité

- TypeScript strict (`noUncheckedIndexedAccess`), ESLint, aucun fichier de plus de 400 lignes.
- **219 tests unitaires** (Vitest), couverture ≈ 96 % de la logique : musique, partitions de tous les morceaux dans toutes les difficultés (chaque note calée sur la grille du BPM, changements de tempo compris), fenêtres de jugement à la milliseconde près, combos, fièvre, attaques du boss, équilibrage par bots simulés (le bot parfait gagne tout en S, un joueur moyen gagne en Normal, un débutant perd en Expert), sauvegarde (corruption, migrations v1 → v2 → v3, fusion de deux onglets ouverts en même temps, valeurs aberrantes, stockage indisponible ou plein, quarantaine d'une sauvegarde illisible), horloge audio (latence de sortie, calibration, pause et reprise), synthèse audio, entrées (clavier des menus, manette sans allocation, tactile multipoint).
- **Bot parfait jusqu'à la dernière note** : pour chaque morceau et chaque difficulté, le bot joue toute la partition sans que le K.-O. ne l'arrête ; la CI exige 100 % de parfaits et aucune note injouable (jamais plus de deux couloirs à la fois : deux pouces).
- **Tests de bout en bout** (Playwright) : un bot joue toute l'histoire du prologue au générique et vérifie la sauvegarde, plus menus au clavier, pause, onglet caché, défaite, restauration d'une sauvegarde corrompue, deux onglets ouverts (aucun n'écrase la progression de l'autre, un effacement volontaire est respecté), calibration complète (frappes en retard puis en avance, mesure figée, conservée au rechargement, cas sans son), bot parfait en Expert sur le morceau le plus dur, combat tactile sur téléphone (tapes en rythme qui touchent les notes), commandes de 44 px au doigt, menus entiers au clavier (dialogues réplique par réplique, Espace, curseurs, Échap) et à la manette simulée, chaque écran qui tient sur téléphone (Pixel 7 et iPhone SE en paysage, téléphone debout : aucun bouton ni titre hors de l'écran, quartiers de la carte distincts, résultats lisibles), combat mis en pause quand on tient le téléphone debout ou qu'il démarre onglet caché, et captures de référence des menus.
- **CI GitHub Actions** qui bloque : types, lint, tests + seuils de couverture, build, tests de bout en bout. Déploiement automatique sur GitHub Pages depuis `main`.
- Mobile : l'horloge audio est la seule référence de temps (figée tant que l'audio ne joue pas réellement), onglet caché = musique et combat en pause, densité de pixels plafonnée, couleurs, polices et dégradés du décor mis en cache (aucune chaîne ni dégradé recréé à chaque image), sprites de notes pré-rendus, images pré-réduites, réserve de particules sans allocation, entrées multipoint horodatées, service worker hors ligne.
- Accessibilité : notes distinguées par la forme (pas seulement la couleur), mode contraste élevé, mouvements réduits, calibration audio, menus jouables entièrement au clavier, à la manette ou au doigt (cibles d'au moins 44 px).

## Développer

```bash
npm install
npm run dev        # serveur de développement
npm run check      # types + lint + tests + build + e2e
npm run music      # régénère les MP3 (nécessite ffmpeg)
npx tsx tools/balance-report.ts   # rapport d'équilibrage par bots
python3 tools/assets.py <png> public/assets/img   # convertit les illustrations en WebP
node tools/captures.mjs http://localhost:4173/ captures   # captures de présentation (après npm run preview)
npx playwright test captures --update-snapshots   # régénère les captures de référence (changement visuel VOULU), relire les images
```

Paramètres d'URL utiles : `?auto=1` (le bot joue), `?vitesse=8` (horloge accélérée, sans musique), `?muet=1`, `?instant=1`.

## À décider par Kevin

- **Décalage audio** : le curseur avance par pas de 5 ms ; un pas plus fin (1 ms) ou plus grossier change la sensation de réglage.
- **Boutons de la manette affichés à l'écran** (A pour valider, B pour revenir…) : la manette marche dans les menus, mais rien ne l'indique.
- **Pause quand la fenêtre perd le focus** (Alt+Tab sur ordinateur) : aujourd'hui seul l'onglet caché ou le téléphone tenu debout mettent le combat en pause ; la musique continue si on clique dans une autre fenêtre.

## Crédits

Univers, personnages, musique et code originaux. Polices Anton, Barlow et Barlow Condensed (SIL Open Font License).
