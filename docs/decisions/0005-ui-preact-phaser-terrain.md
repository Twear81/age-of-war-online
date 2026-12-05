# ADR-0005 — Interface en Preact, Phaser réservé au champ de bataille

- Statut : Acceptée (2026-12-05)

## Contexte

En v1, tout était dessiné dans Phaser : menus, boutons, HUD, calques, toasts. Chaque bouton demandait du code
de mise en page, de survol et d'état à la main, et la v2 ajoute beaucoup d'interface (sous-menus d'actions,
4 emplacements de tourelle, attaque spéciale, mini-carte, réglages audio). Ce code devenait le plus gros du client.

## Décision

- **Preact + `@preact/signals`** pour toute l'interface (menu, HUD, barre d'actions, calques), en DOM/CSS.
  Preact (≈ 4 Ko) plutôt que React pour la taille ; les signals évitent un gestionnaire d'état.
- **Phaser** ne rend que le champ de bataille (décor, bases, unités, effets) et joue les sons.
- L'interface est écrite en pixels logiques 1280×720 puis mise à l'échelle d'un bloc (`transform: scale`) dans une
  scène 16:9 : elle reste alignée sur le canevas Phaser (`Scale.FIT`).
- Les entrées (clavier, souris, défilement par les bords) passent toutes par le DOM ; l'entrée Phaser est désactivée.
  Le pont Preact ↔ Phaser se limite à quelques signals (`app/store.ts` : entrée caméra, défilement courant) et à la
  `MatchSession` (état distant + événements).

## Conséquences

- Composants courts et déclaratifs ; boutons accessibles (vrais `<button>`, focus, lecteurs d'écran) et testables
  par Playwright avec des `data-testid`.
- Colyseus mute l'état sur place : un composant qui lit l'état distant doit lire `session.version.value` pour être
  ré-rendu à chaque patch (sinon l'optimisation des signals le fige quand ses props ne changent pas de référence).
- Preact 11 n'ajoute plus `px` aux styles numériques : toujours écrire les unités (`` `${n}px` ``).
- Deux technologies de rendu dans le client, mais aux responsabilités disjointes.
