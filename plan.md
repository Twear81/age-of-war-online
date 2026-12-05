# Plan — retours de playtest (5 décembre 2026)

Branche : `feat/retours-playtest`. Une case cochée = fait, testé et poussé.

## Interface

- [x] Le menu audio en bas à droite était recouvert par « Abandonner » → abandon déplacé en bas à gauche.
- [x] Descriptions d'unités (bandeau sous le menu Unités) retirées.
- [x] Cliquer sur une unité de la file de production l'annule (remboursée à 100 %), nouvelle commande `cancelSpawn`.
- [x] Super pouvoir en haut à droite, sous la barre d'actions : jauge qui se remplit + icône du pouvoir
      avec l'icône dédiée du pouvoir.
- [x] Plus aucun chiffre de dégâts flottant (unités et base).

## Caméra et carte

- [x] Caméra replacée sur sa propre base au début de chaque manche (revanche comprise).
- [x] Vue en miroir : chaque joueur voit sa base à gauche et l'ennemi à droite (le joueur 2 a l'écran inversé).
- [x] Carte plus petite : 2400 → 1700 (un écran et un tiers), portée des pouvoirs ajustée.

## Équilibrage

- [x] Unités plus fortes mais plus chères : coût × 1,5, PV et dégâts × 1,6 ; seuils d'XP × 1,4 et dégâts
      des pouvoirs × 1,6 pour garder le rythme (dernier âge vers 13 min entre bots).

## Animations

- [x] Les personnages n'étaient pas animés : les frames du JSON Aseprite étaient mal nommées (Phaser
      cherche « 0 », « 1 »…). Corrigé + test qui vérifie toutes les planches.

## Audio

- [x] Musique : « Glorious Morning » (Waterflame) en boucle pour tous les âges. Fichier hors git (dépôt public),
      embarqué dans l'image Docker construite en local.
- [x] Bruitages par ère : apparition d'unité propre à chaque ère, 35 nouveaux sons d'unités et de tourelles
      qui sonnaient faux (char = coup de canon, couleuvrinier ≠ mousquet, raptor, méca, titan, mitrailleuse…).

## Super pouvoirs

- [x] Supprimer le fondu sombre plein écran au lancement.
- [x] Animations refaites, une mise en scène par pouvoir : météores enflammés avec traînées et cratères,
      volée de flèches tirée depuis son camp (flèches plantées au sol), boulets et fumée, escadrille qui
      passe et largue, laser orbital (réticules puis faisceau qui balaie) ; secousse de caméra, éclats,
      poussière, traces brûlées au sol. Particules générées à l'exécution, aucun fichier en plus.

## Graphismes

- [x] Décors moins « cheap » : plus de plans, de détails et de lumière, au format de la nouvelle carte (1700) :
      rayons de soleil, brume, nuages ombrés, faune/véhicules dans le ciel, premier plan (fougères, blé,
      vignes, barbelés, bornes), détails au sol (squelette, pavés, ornières, cratères, grille lumineuse).
- [x] Drapeaux médiévaux : accrochés à leur mât, lui-même planté sur un merlon (et plus dans le vide).
- [x] Couleurs des joueurs (bleu / rouge) sur les bases de tous les âges : drapeaux **et** détails
      (tentures, peintures, dôme, bandeau, énergie) ; une image par camp (`bases/<âge>-<camp>.png`).
- [x] Nouvelle passe sur les bâtiments (bases) : appareil de pierre, fenêtres éclairées, portes, tentes,
      lierre, sacs de sable, insignes, socles.
- [x] Icône dédiée pour chaque super pouvoir (médaillon `portraits/<id>.png`, utilisée par le HUD).

## Livraison

- [ ] lint, typecheck, tests, build, e2e et e2e navigateur au vert ; docs à jour.
- [ ] PR, fusion, redéploiement sur le homelab (app-103).
