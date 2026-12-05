# Plan — retours de playtest (5 décembre 2026)

Branche : `feat/retours-playtest`. Une case cochée = fait, testé et poussé.

## Interface

- [x] Le menu audio en bas à droite était recouvert par « Abandonner » → abandon déplacé en bas à gauche.
- [x] Descriptions d'unités (bandeau sous le menu Unités) retirées.
- [x] Cliquer sur une unité de la file de production l'annule (remboursée à 100 %), nouvelle commande `cancelSpawn`.
- [x] Super pouvoir en haut à droite, sous la barre d'actions : jauge qui se remplit + icône du pouvoir
      (l'icône dédiée par pouvoir arrive avec la passe graphique, en attendant : éclair générique).
- [x] Chiffres de dégâts (« -1 ») sur les unités supprimés (gardés sur la base) — _à confirmer_.

## Caméra et carte

- [x] Joueur 2 : caméra replacée sur sa propre base au début de chaque manche (revanche comprise) — _à confirmer_.
- [x] Carte plus petite : 2400 → 1700 (un écran et un tiers), portée des pouvoirs ajustée.

## Équilibrage

- [x] Unités plus fortes mais plus chères : coût × 1,5, PV et dégâts × 1,6 ; seuils d'XP × 1,4 et dégâts
      des pouvoirs × 1,6 pour garder le rythme (dernier âge vers 13 min entre bots).

## Animations

- [x] Les personnages n'étaient pas animés : les frames du JSON Aseprite étaient mal nommées (Phaser
      cherche « 0 », « 1 »…). Corrigé + test qui vérifie toutes les planches.

## Audio

- [ ] Musique : « Glorious Morning » (Waterflame) pour tous les âges — _fichier à fournir_ (voir questions).
      Le jeu joue déjà `client/src/assets/files/music/battle.ogg|mp3` en boucle pendant la partie.
- [ ] Bruitages par ère : chaque ère doit avoir son identité sonore (os/bois, acier, poudre, moderne,
      énergie), avec des sons propres aux unités qui sonnaient faux (char = coup de canon et non fusil,
      couleuvrinier ≠ mousquet, raptor, méca, titan…), tourelles et apparition d'unité comprises.

## Super pouvoirs

- [ ] Supprimer le fondu sombre plein écran au lancement.
- [ ] Animations refaites, une mise en scène par pouvoir : météores enflammés avec traînées et cratères,
      volée de flèches, boulets et fumée, avions qui passent et larguent, laser orbital chargé puis balayé ;
      secousse de caméra, éclats, poussière.

## Graphismes

- [ ] Décors moins « cheap » : plus de plans, de détails et de lumière, au format de la nouvelle carte (1700).
- [ ] Drapeaux médiévaux : accrochés à leur mât (ils flottent dans le vide) et aux couleurs de chaque joueur
      (bleu / rouge) au lieu d'une couleur commune.
- [ ] Nouvelle passe sur les bâtiments (bases) qui font cheap.
- [ ] Icône dédiée pour chaque super pouvoir (utilisée par le HUD).

## Livraison

- [ ] lint, typecheck, tests, build, e2e et e2e navigateur au vert ; docs à jour.
- [ ] PR, fusion, redéploiement sur le homelab (app-103).
