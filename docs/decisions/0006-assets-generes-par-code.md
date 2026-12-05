# ADR-0006 — Graphismes et bruitages générés par code

- Statut : Acceptée (2026-12-05)

## Contexte

Le jeu tournait avec des formes géométriques et sans son. Il faut des assets **gratuits**, redistribuables dans un
dépôt public, et surtout **dans une seule direction artistique** : mélanger des packs gratuits d'auteurs différents
donne des styles, des échelles et des palettes incohérents. Les sites de packs ne sont pas non plus accessibles de
façon fiable depuis l'outillage (téléchargements bloqués).

## Décision

- **Graphismes** : dessin vectoriel en TypeScript (`scripts/assets/art/`), style cartoon cel-shadé commun (contour
  sombre unique, ombrage deux tons, palette par âge partagée). Squelette humanoïde articulé et poses pour les
  animations ; générateurs dédiés pour montures et véhicules. Rastérisation par Chromium (Playwright) en PNG/WebP
  à `RES = 3` px par unité de monde, planches au format JSON Aseprite déjà lu par le client.
- **Bruitages** : synthèse audio hors ligne (`scripts/assets/audio/`), encodage OGG + MP3 par ffmpeg.
- Les fichiers produits sont **committés** : ni le build ni le CI n'ont besoin de Chromium ou de ffmpeg pour ça.
- Le client affiche les images à l'échelle fixe `1 / ASSET_RESOLUTION` (pas de recadrage à une hauteur cible).

## Conséquences

- Assets originaux, sous la licence du code, régénérables à l'identique (`npm run assets:art`, `npm run assets:sfx`).
- Retoucher le style = modifier une constante (palette, contour) et régénérer ; tout reste cohérent.
- Le rendu reste simple comparé à un artiste : on accepte ce plafond. Remplacer un asset par un fichier fait main
  reste possible (même nom, même échelle) sans toucher au code.
- La convention d'échelle s'impose aux assets fournis à la main : 3 px par unité de monde.
