# client — règles locales

- **Aucune simulation qui fasse autorité** : le client lit l'état serveur, l'interpole, et envoie des commandes.
  Il peut lire `@aow/shared/data` pour afficher coûts et noms, jamais pour décider d'un résultat.
- **Interface en Preact** (`src/ui/`, DOM + CSS), **Phaser uniquement pour le champ de bataille** (`src/game/`).
  Le pont entre les deux passe par les signals de `src/app/` (voir ADR-0005).
- Rendu isolé dans `src/render/` : une vue par type d'entité. `BattleScene` ne dessine pas directement d'entité.
- Assets par convention dans `src/assets/files/` (voir `docs/assets.md`) : jamais d'URL d'asset en dur, tout asset
  est optionnel (repli géométrique / silence).
- Interface écrite en pixels logiques 1280×720 (mise à l'échelle par `Stage`). Preact 11 : toujours écrire
  les unités CSS (`` `${n}px` ``), il ne les ajoute plus.
- Un composant qui lit l'état distant lit aussi `session.version.value` (Colyseus mute l'état sur place).
- Chaque action a un **bouton cliquable** ET un raccourci clavier (`KeyboardEvent.code`, compatible AZERTY) ;
  aucune info indispensable au survol uniquement. Éléments interactifs marqués `data-ui` (bloque le défilement
  par les bords) et `data-testid` pour Playwright.
- Logique testable (caméra, raccourcis, résolution d'assets, interpolation) en fonctions pures, testées dans `client/test/`.
- Changement visible à l'écran : `npm run build && npm run e2e:browser` et regarder `test-results/browser/`.
- Textes d'interface en français.
