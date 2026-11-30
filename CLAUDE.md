# KEVPULSE

Jeu de combat rythmique dans le navigateur : **TypeScript strict + Vite + Canvas 2D**, sans framework. Écrans en DOM, musique rendue hors ligne par un synthétiseur maison (`npm run music`), bruitages en Web Audio. Publié sur GitHub Pages quand la CI de `main` est verte.

**Kevin décide du game design.** Ne pas changer les partitions, l'équilibrage (`src/fight/balance.ts`), les morceaux, les dialogues ni les textes sans son accord, sauf bug avéré (décrit dans le commit). Les questions ouvertes sont listées dans le README (« À décider par Kevin »).

## Règles

1. Une tâche n'est finie que si `npm run check` est vert (types, lint, tests + seuils de couverture, build, e2e ordinateur + téléphone). Avant une fusion, la CI GitHub doit être verte.
2. **Aucun fichier de plus de 400 lignes** : découper par responsabilité.
3. La logique (`src/music/`, `src/chart/`, `src/fight/`, `src/save/`, `src/story/`) est pure et testée sous Node ; l'horloge audio (`src/audio/clock.ts`) est la seule référence de temps d'un combat.
4. Sauvegarde (`src/save/`) : tout changement de format incrémente la version, ajoute une migration et un test. Somme de contrôle, copie de secours jamais écrasée, sauvegarde plus récente jamais écrasée, deux onglets fusionnés.
5. Pas d'allocation par image dans la boucle du combat et le rendu (couleurs, dégradés et sprites en cache, particules recyclées).
6. Menus jouables au clavier, à la manette et au doigt (cibles ≥ 44 px) ; tout écran doit tenir sur téléphone en paysage (iPhone SE 667 × 375) et debout (`e2e/ecrans-mobile.spec.ts`). Le combat se met en pause onglet caché ou téléphone debout.
7. Changement visuel voulu : `npx playwright test captures --update-snapshots`, relire les images avant de les committer.
8. Machine partagée : port Playwright au hasard (`PW_PORT=5xxx`), jamais de serveur réutilisé, 2 workers au plus. Ne jamais désactiver ni sauter un test pour obtenir du vert. Commits petits, en français.

## Commandes

```bash
npm ci
npm run dev                    # jeu en local
npm run check                  # tout
npm run test:cover             # tests unitaires + couverture
npm run build && PW_PORT=5741 npm run e2e   # bout en bout (navigateur préinstallé : PW_CHROMIUM=/chemin/chrome)
npx tsx tools/balance-report.ts             # rapport d'équilibrage par bots
```

Paramètres d'URL : `?auto=1` (le bot joue), `?vitesse=8`, `?muet=1`, `?instant=1`. `window.__kevpulse()` expose l'écran, la sauvegarde et l'état du combat aux tests.
