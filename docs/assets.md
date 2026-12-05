# Assets graphiques et sonores

Le jeu tourne **sans aucun asset** : chaque entité a un rendu géométrique et l'absence d'un son vaut silence.
Pour habiller le jeu, il suffit de **déposer des fichiers** dans `client/src/assets/files/` en respectant les noms
ci-dessous. Aucun code à modifier : `import.meta.glob` les découvre au build (`src/assets/manifest.ts`) et
`resolveAssets()` (`src/assets/resolve.ts`, testé) décide quoi charger. Un fichier absent n'est jamais demandé
au serveur (pas de 404).

Règle de nommage : `<dossier>/<identifiant>.<extension>`. Pas de sous-dossier. Identifiant = celui des
données (`shared/src/data`), sensible à la casse.

## Images

| Dossier        | Identifiant                                                  | Utilisation                                           |
| -------------- | ------------------------------------------------------------ | ----------------------------------------------------- |
| `units/`       | id d'unité (`clubman`, `tank`…)                              | sprite de l'unité sur le terrain                      |
| `turrets/`     | id de tourelle (`slingTower`…)                               | tourelle posée sur la base                            |
| `bases/`       | id d'âge (`prehistory`, `medieval`…)                         | base du joueur pour cet âge                           |
| `backgrounds/` | id d'âge                                                     | décor (remplace ciel et collines), étiré sur le monde |
| `projectiles/` | id de l'unité ou tourelle qui tire, ou id d'attaque spéciale | projectile d'un tir, ou projectile d'attaque spéciale |
| `portraits/`   | id d'unité ou de tourelle                                    | icône des boutons de la barre d'actions               |

- Formats : `webp` (prioritaire) ou `png`. Pixel art accepté (les portraits sont affichés en `pixelated`).
- Les sprites d'unité **regardent vers la droite** ; ceux du joueur de droite sont retournés automatiquement.
- Point d'ancrage : bas-centre (les pieds sur le sol).

### Animations (Aseprite)

Pour animer une unité, exporter depuis Aseprite une planche et son JSON **avec le même nom** :
`units/clubman.png` + `units/clubman.json` (export « Array », avec les _tags_). Tags reconnus :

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

| Clé                         | Déclencheur                                                        |
| --------------------------- | ------------------------------------------------------------------ |
| `spawn`                     | une de vos unités sort de la base                                  |
| `hit-melee`                 | coup au corps à corps                                              |
| `shot`                      | tir d'une unité à distance                                         |
| `turret-shot`               | tir de tourelle                                                    |
| `death`                     | mort d'une unité                                                   |
| `base-hit`                  | votre base est touchée                                             |
| `evolve`                    | passage à l'âge suivant                                            |
| `turret-build`              | tourelle posée                                                     |
| `turret-sell`               | tourelle revendue                                                  |
| `special` / `special-<id>`  | lancement d'une attaque spéciale (générique / précise)             |
| `special-hit` / `special-hit-<id>` | chaque salve d'une attaque spéciale                         |
| `victory` / `defeat`        | fin de partie                                                      |
| `reject`                    | commande refusée (or insuffisant…)                                 |

**Variantes.** `hit-melee`, `shot`, `turret-shot` et `death` se déclinent par unité/tourelle puis par âge ;
le premier fichier présent est joué : `shot-tank` → `shot-modern` → `shot`. Les variantes fournies :

| Âge           | Matière sonore                                      |
| ------------- | --------------------------------------------------- |
| `prehistory`  | bois, pierre, cuir (massue, fronde, catapulte)      |
| `medieval`    | acier qui résonne, cordes d'arc et d'arbalète       |
| `renaissance` | rapière, poudre noire (mousquet, canon)             |
| `modern`      | coups secs, armes à feu modernes, obusier           |
| `future`      | lame d'énergie, plasma, canon ionique               |

**Mixage en jeu.** Chaque lecture varie de ±5 % en hauteur (pas de répétition mécanique) ; les sons sont
atténués et latéralisés (stéréo) selon leur position par rapport à la caméra ; un même son est limité à
4 voix simultanées et 70 ms entre deux déclenchements.

## Droits

Le dépôt est public : **n'y déposer que des fichiers dont vous avez les droits de redistribution** (créations
propres, CC0 / CC-BY avec crédit dans ce fichier, licences commerciales qui l'autorisent). Ne pas extraire de
musique, de sprites ou de sons d'autres jeux ou de vidéos (YouTube, etc.). Pour un usage strictement privé avec
des fichiers non redistribuables, les monter dans l'image Docker au lieu de les committer.

### Crédits

- Bruitages : générés par le projet (`scripts/assets/`), même licence que le code.
- Aucun asset tiers pour l'instant.
