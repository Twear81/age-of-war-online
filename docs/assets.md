# Assets graphiques et sonores

Le jeu tourne **sans aucun asset** : chaque entité a un rendu géométrique et l'absence d'un son vaut silence.
Pour habiller le jeu, il suffit de **déposer des fichiers** dans `client/src/assets/files/` en respectant les noms
ci-dessous. Aucun code à modifier : `import.meta.glob` les découvre au build (`src/assets/manifest.ts`) et
`resolveAssets()` (`src/assets/resolve.ts`, testé) décide quoi charger. Un fichier absent n'est jamais demandé
au serveur (pas de 404).

Règle de nommage : `<dossier>/<identifiant>.<extension>`. Pas de sous-dossier. Identifiant = celui des
données (`shared/src/data`), sensible à la casse.

## Images

Les images fournies sont **générées par code** (`npm run assets:art`, sources dans `scripts/assets/art/`,
voir [ADR-0006](decisions/0006-assets-generes-par-code.md)). Galerie après génération :
`test-results/assets/art.html`.

| Dossier        | Identifiant                                                        | Utilisation                                           |
| -------------- | ------------------------------------------------------------------ | ----------------------------------------------------- |
| `units/`       | id d'unité (`clubman`, `tank`…)                                    | sprite de l'unité sur le terrain                      |
| `turrets/`     | id de tourelle (`slingTower`…)                                     | tourelle posée sur la base                            |
| `bases/`       | `<âge>-<camp>` (`medieval-0` bleu, `medieval-1` rouge) ou id d'âge | base du joueur pour cet âge, à ses couleurs           |
| `backgrounds/` | id d'âge                                                           | décor plein cadre (ciel, collines **et sol**)         |
| `projectiles/` | id de l'unité ou tourelle qui tire, ou id d'attaque spéciale       | projectile d'un tir, ou projectile d'attaque spéciale |
| `portraits/`   | id d'unité, de tourelle ou d'attaque spéciale                      | icône des boutons et du panneau d'attaque spéciale    |

- Formats : `webp` (prioritaire) ou `png`.
- **Échelle : 3 px par unité de monde** (`ASSET_RESOLUTION` dans `client/src/render/layout.ts`). Les unités,
  tourelles, bases et projectiles sont affichés à l'échelle 1/3, sans recadrage : une unité de 22 de large
  mesure environ 66 px de large dans son image. Le décor fait 1700 × 720 (taille du monde, affiché tel quel).
- Les sprites **regardent vers la droite** ; ceux du joueur de droite sont retournés automatiquement.
- Point d'ancrage : bas-centre (les pieds sur le sol) pour unités, tourelles et bases ; centre pour les
  projectiles, orientés selon leur trajectoire.
- Bases : les emplacements de tourelle sont sur le flanc droit, à 55 unités du centre, aux hauteurs
  −62, −100, −138, −176 (consoles dessinées à ces endroits).
- Bases : une image par camp ; drapeaux, tentures et lumières prennent la couleur du joueur (bleu ou rouge).
  À défaut, `bases/<âge>.png` sert aux deux camps.
- Portraits : 80 × 76 px (affichés à 40 × 38).

### Direction artistique

Cartoon cel-shadé, identique pour tous les assets :

- un seul contour, sombre (`#1d1724`), d'épaisseur constante à l'écran quelle que soit la taille de l'objet ;
- ombrage à deux tons nets (liseré clair en haut à gauche, ombre violacée en bas à droite), jamais de dégradé doux
  sur les personnages ;
- palette commune (`scripts/assets/art/palette.ts`), une matière par âge : fourrure, os et pierre ; acier, bois et
  tissu ; laiton, cuir et chapeaux à plume ; kaki et acier bronzé ; blanc et énergie cyan/magenta ;
- têtes légèrement agrandies pour la lisibilité ; membres de l'arrière plus sombres pour la profondeur ;
- décors en perspective atmosphérique : plans lointains sans contour et peu contrastés, premier plan contouré.
- végétation et décor de premier plan construits à partir d'aides réutilisables (`foliage`, `tree`, `pine`, `cypress`, `palm`, `frond`, `fern`, `bush`, `rock`, `house`) : feuillage en amas contouré d'un seul trait, ombre et reflet, variations stables tirées de la position.
- décors : seules les parties fixes sont dans l'image (volcans à cratère et coulées de lave, montagnes
  enneigées, château, tours de moulin, antennes). Tout ce qui bouge est animé par le client
  (`client/src/render/views/Ambience.ts`) : nuages qui dérivent, oiseaux et ptérosaures qui battent des
  ailes, fumée des volcans et cheminées, braises, ailes de moulin, bannières, hélicoptère, montgolfière,
  projecteurs, engins volants, étoiles et balises. Les deux côtés partagent les points d'ancrage de
  `client/src/render/sceneryAnchors.ts` : déplacer un cratère ou un moulin se fait à un seul endroit.

Les deux camps utilisent les mêmes sprites : le sens de marche, le liseré au sol et la barre de vie les distinguent.

### Animations (Aseprite)

Une unité animée est une planche et son JSON **du même nom** (`units/clubman.png` + `units/clubman.json`, format
d'export « Array » d'Aseprite avec les _tags_) : le générateur produit ce format, et une planche faite dans
Aseprite fonctionne de la même façon. Tags reconnus (images générées : 8, 4, 6 et 6) :

| Tag      | Joué quand                         | Boucle |
| -------- | ---------------------------------- | ------ |
| `walk`   | l'unité avance                     | oui    |
| `idle`   | l'unité attend ou entre deux coups | oui    |
| `attack` | à chaque coup porté                | non    |
| `death`  | à la mort, avant de disparaître    | non    |

Un tag manquant est simplement ignoré (l'unité garde l'animation courante).

### Identifiants actuels

| Âge           | Unités                                  | Tourelles                                  | Spéciale        |
| ------------- | --------------------------------------- | ------------------------------------------ | --------------- |
| `prehistory`  | `clubman` `slinger` `dinoRider`         | `slingTower` `rockCatapult` `boneBallista` | `meteorShower`  |
| `medieval`    | `swordsman` `archer` `knight`           | `crossbowTower` `mangonel` `trebuchet`     | `arrowRain`     |
| `renaissance` | `duelist` `musketeer` `cannon`          | `culverin` `mortar` `bombard`              | `cannonBarrage` |
| `modern`      | `commando` `rifleman` `tank`            | `machineGun` `rocketLauncher` `howitzer`   | `airStrike`     |
| `future`      | `cyborg` `plasmaTrooper` `mech` `titan` | `laserTurret` `ionCannon` `plasmaTower`    | `orbitalLaser`  |

## Sons

Formats : `ogg` (prioritaire), `mp3`, `m4a`, `wav`. Fournir `ogg` **et** `mp3` couvre tous les navigateurs ;
le premier format lisible est pris.

### Musique

| Fichier              | Rôle                                                                               |
| -------------------- | ---------------------------------------------------------------------------------- |
| `music/battle.<ext>` | musique de partie, **jouée en boucle** du début du combat jusqu'à la fin de partie |

Préparer un fichier qui boucle proprement (fin raccordée au début). Volume et coupure : boutons en bas à droite,
préférences mémorisées dans le navigateur.

### Bruitages (`sfx/`)

Les bruitages fournis sont **générés par synthèse** (`npm run assets:sfx`, recettes dans
`scripts/assets/audio/sounds.ts`) : originaux, libres de droits, régénérables à l'identique (ffmpeg requis
pour l'encodage). Écoute rapide : `test-results/assets/sounds.html` après génération.

| Clé                                | Déclencheur                                            |
| ---------------------------------- | ------------------------------------------------------ |
| `spawn`                            | une de vos unités sort de la base (variante par âge)   |
| `hit-melee`                        | coup au corps à corps                                  |
| `shot`                             | tir d'une unité à distance                             |
| `turret-shot`                      | tir de tourelle                                        |
| `death`                            | mort d'une unité                                       |
| `base-hit`                         | votre base est touchée                                 |
| `evolve`                           | passage à l'âge suivant                                |
| `turret-build`                     | tourelle posée                                         |
| `turret-sell`                      | tourelle revendue                                      |
| `special` / `special-<id>`         | lancement d'une attaque spéciale (générique / précise) |
| `special-hit` / `special-hit-<id>` | chaque salve d'une attaque spéciale                    |
| `victory` / `defeat`               | fin de partie                                          |
| `reject`                           | commande refusée (or insuffisant…)                     |

**Variantes.** `hit-melee`, `shot`, `turret-shot` et `death` se déclinent par unité/tourelle puis par âge ;
le premier fichier présent est joué : `shot-tank` → `shot-modern` → `shot`. `spawn` se décline par âge
(`spawn-medieval`…). Chaque âge a sa matière sonore :

| Âge           | Matière sonore                                 |
| ------------- | ---------------------------------------------- |
| `prehistory`  | bois, pierre, cuir (massue, fronde, catapulte) |
| `medieval`    | acier qui résonne, cordes d'arc et d'arbalète  |
| `renaissance` | rapière, poudre noire (mousquet, canon)        |
| `modern`      | coups secs, armes à feu modernes, obusier      |
| `future`      | lame d'énergie, plasma, canon ionique          |

Variantes propres à une unité ou une tourelle, quand le son de l'âge ne lui ressemble pas : massue, morsure
et cri du raptor, cris de chute, chevalier (lance, armure qui s'effondre), mousquet à silex, coup de canon
du couleuvrinier, couteau du commando, rafale du tireur, canon du char, laser lourd du méca, marteau du
titan, explosions du char / méca / titan ; tourelles : fronde, baliste, arbalète, trébuchet, mortier,
bombarde, mitrailleuse, lance-roquettes, obusier, laser, canon ionique, plasma. Apparition : tambours
(préhistoire), cor (médiéval), roulement de caisse claire (renaissance), culasse (moderne), téléportation (futur).

**Mixage en jeu.** Chaque lecture varie de ±5 % en hauteur (pas de répétition mécanique) ; les sons sont
atténués et latéralisés (stéréo) selon leur position par rapport à la caméra ; un même son est limité à
4 voix simultanées et 70 ms entre deux déclenchements.

## Droits

Le dépôt est public : **n'y déposer que des fichiers dont vous avez les droits de redistribution** (créations
propres, CC0 / CC-BY avec crédit dans ce fichier, licences commerciales qui l'autorisent). Ne pas extraire de
musique, de sprites ou de sons d'autres jeux ou de vidéos (YouTube, etc.). Pour un usage strictement privé avec
des fichiers non redistribuables, les monter dans l'image Docker au lieu de les committer.

### Crédits

- Graphismes et bruitages : générés par le projet (`scripts/assets/`), même licence que le code.
- Musique de partie : « Glorious Morning », Waterflame. Morceau sous droits d'auteur, **non versionné**
  (`client/src/assets/files/music/` est dans `.gitignore`) : il est déposé à la main sur le poste qui construit
  l'image Docker, et embarqué dans l'image. Un clone du dépôt joue donc sans musique.
