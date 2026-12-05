# Age of War Versus

Jeu de stratégie 2D **1v1 en ligne**, inspiré d'Age of War, jouable dans le navigateur (PC).
Chaque joueur défend sa base à un bout d'une ligne, produit des unités, évolue d'âge et cherche à détruire la base adverse.

- **TypeScript partout**, monorepo **npm workspaces**
- Serveur autoritaire **Colyseus 0.18** (20 ticks/s) ; client **Preact** (interface) + **Phaser 4** (champ de bataille) + **Vite**
- Simulation de jeu **pure et testée** dans `shared/`, partagée par le serveur (et lue par le client pour l'affichage)
- **5 âges**, 16 unités, 15 tourelles, 4 emplacements de tourelle, une attaque spéciale par âge
- Caméra qui **défile quand la souris touche un bord**, barre d'actions en haut à droite, mini-carte
- Style minimaliste (formes géométriques) **remplaçable sans code** par des sprites, sons et musique déposés dans
  `client/src/assets/files/` ([docs/assets.md](docs/assets.md))

## Démarrage rapide

Prérequis : Node.js 24 LTS (`nvm use`).

```bash
npm install
npm run dev        # serveur sur :2567 + client sur http://localhost:5173 (hot reload)
```

Ouvrez deux onglets sur `http://localhost:5173` : « Créer une partie » dans l'un, saisissez le code dans l'autre.

## Commandes

| Commande                          | Rôle                                                                                          |
| --------------------------------- | --------------------------------------------------------------------------------------------- |
| `npm run dev`                     | Serveur (tsx watch) + client (Vite) en parallèle                                              |
| `npm test`                        | Tests Vitest (simulation, serveur, client : caméra, raccourcis, assets…)                      |
| `npm run lint` / `npm run format` | Biome (vérification / correction)                                                             |
| `npm run typecheck`               | `tsc --noEmit` sur tous les packages                                                          |
| `npm run build`                   | Build de production (client Vite + bundle serveur esbuild)                                    |
| `npm start`                       | Serveur de production : client statique + WebSocket sur le port 2567                          |
| `npm run e2e`                     | Lance un serveur, deux bots jouent une partie complète jusqu'à la victoire                    |
| `npm run e2e:browser`             | Après `npm run build` : deux vrais onglets Chromium (Playwright) jouent et vérifient le rendu |
| `npm run assets:sfx`              | Régénère les bruitages (synthèse audio maison, ffmpeg requis)                                 |
| `npm run assets:art`              | Régénère les graphismes (dessin vectoriel maison rastérisé par Chromium/Playwright)           |

## Comment jouer

La barre d'actions est **en haut à droite** ; « Unités », « Tourelles » et « Vendre » ouvrent un sous-menu au même
endroit (avec « Retour »). Chaque bouton affiche son coût et sa touche.

| Action                                                    | Bouton                      | Clavier                    |
| --------------------------------------------------------- | --------------------------- | -------------------------- |
| Produire une unité de votre âge                           | Unités → unité              | `1` `2` `3` (`4` au Futur) |
| Construire une tourelle dans le premier emplacement libre | Tourelles → tourelle        | `T` puis `1` `2` `3`       |
| Revendre une tourelle (50 %)                              | Vendre → emplacement        | `V` puis `1`–`4`           |
| Acheter un emplacement de tourelle (jusqu'à 4)            | Emplacement                 | `P`                        |
| Évoluer vers l'âge suivant (quand l'XP suffit)            | Évoluer                     | `E`                        |
| Attaque spéciale (recharge 60 s)                          | bouton rond en bas à gauche | `Espace`                   |
| Revenir au menu d'actions                                 | Retour                      | `Échap`                    |
| Déplacer la caméra                                        | souris au bord / mini-carte | `←` `→`                    |

- **Or** : revenu passif (qui augmente à chaque âge) + récompense à chaque unité ennemie tuée.
- **XP** : dégâts infligés et subis, kills. Cinq âges : Préhistoire → Médiéval → Renaissance → Moderne → Futur.
- File de production de 5 unités max. Les unités avancent, se suivent, et attaquent le premier ennemi (ou la base) à portée.
- Victoire quand la base adverse tombe à 0 PV. « Revanche » relance une partie dans le même salon.

Règles et valeurs détaillées : [docs/game-design.md](docs/game-design.md).

## Structure

```
shared/   données d'équilibrage (src/data) + simulation déterministe (src/sim) + tests
server/   Colyseus : salon par code, boucle 20 ticks/s, validation des commandes, reconnexion
client/   Preact (menu, HUD, barre d'actions, mini-carte) + Phaser (champ de bataille interpolé, caméra, audio)
          src/assets/files/ : sprites, sons et musique déposés par convention (docs/assets.md)
scripts/  e2e.ts (bots de bout en bout), browser-e2e.ts (Playwright), balance.ts, design-tables.ts
docs/     game-design, reference-analysis, architecture, protocol, deployment, assets, decisions (ADR)
```

Voir [docs/architecture.md](docs/architecture.md) et [AGENTS.md](AGENTS.md) (conventions, Definition of done).

## Déploiement (Docker + Caddy)

```bash
docker compose up -d --build     # image multi-stage, utilisateur non-root, port 2567
```

Bloc Caddy (les WebSockets passent sans configuration spéciale) :

```caddyfile
aow.example.com {
	encode zstd gzip
	reverse_proxy 192.168.1.50:2567
}
```

**Authelia** : si vos sous-domaines sont protégés par `forward_auth`, ajoutez une règle **bypass** pour ce sous-domaine
(votre adversaire n'a pas de compte ; l'accès à une partie exige son code) :

```yaml
access_control:
  rules:
    - domain: aow.example.com
      policy: bypass
```

Détails (variables d'environnement, exploitation) : [docs/deployment.md](docs/deployment.md).

## Décisions

Choix pris pendant le prototype quand le cahier des charges laissait la place (les choix structurants ont un ADR
dans [docs/decisions/](docs/decisions/)).

**Règles**

- On ne produit que les unités de **son âge courant** ; les touches `1`–`4` suivent l'âge.
- L'**XP est cumulative** : évoluer ne la consomme pas. En évoluant, la base gagne la différence de PV max entre les âges.
- Attaques à distance **instantanées** (pas de projectile simulé) ; le projectile est purement visuel.
- Cible : l'ennemi **le plus proche** à portée, sinon la base. Les coups d'un même tick sont **simultanés**
  (deux unités peuvent s'entretuer) ; match nul possible si les deux bases tombent au même tick.
- Seuls les **alliés** bloquent le point d'apparition (une base assiégée peut toujours produire).
- Tourelles : 1 emplacement au départ, jusqu'à 4 achetables ; une tourelle se pose dans le premier emplacement libre,
  il faut **vendre** (50 %) pour la remplacer. Les tourelles des âges précédents restent en place après une évolution.
- Attaque spéciale : une par âge, recharge de 60 s, frappe la moitié adverse du terrain en plusieurs salves.
- L'or est un nombre décimal dans la simulation (revenu passif continu), affiché arrondi à l'entier inférieur.

**Réseau et salon**

- Codes de salon de **5 caractères** sans caractères ambigus (`0/O`, `1/I/L` exclus). Salons **privés** (jamais
  trouvés par matchmaking). Le créateur joue à gauche (bleu), l'invité à droite (rouge).
- Pendant une déconnexion, la **partie est en pause** (plus juste que de laisser la base se faire détruire) ;
  forfait après 30 s. Quitter volontairement en cours de partie = forfait.
- Les commandes sont refusées pendant le compte à rebours et après la fin (`not_playing`).
- Le test e2e accélère la simulation avec `SIM_SPEED=10` (10 pas par tick, même `dt`) : le déterminisme est
  préservé et une partie complète tient en ~20 s réelles. En production, `SIM_SPEED` reste à 1.
- Le schéma Colyseus est une projection de l'état de simulation (copié à chaque tick) ; les événements visuels
  (coups, morts, tirs) partent dans un message `events` séparé. Le client décode l'état par réflexion.
- Revanche : quand les deux joueurs l'ont demandée, nouvelle partie dans le même salon, mêmes côtés.
- Après un rechargement de page, le client reprend automatiquement la partie (jeton de reconnexion en `sessionStorage`).

**Technique**

- `step()` est déterministe et sans effet de bord externe, mais **modifie l'état reçu** (pas de copie à chaque tick).
- Le monde fait 2400 unités (1:1 en pixels) pour une vue de 1280 px : la caméra défile (bords de l'écran, `←` `→`,
  mini-carte), comme dans le genre.
- Interface en **Preact + signals** (DOM/CSS) et Phaser limité au champ de bataille : beaucoup moins de code qu'une
  interface dessinée dans le canevas ([ADR-0005](docs/decisions/0005-ui-preact-phaser-terrain.md)).
- Schéma déclaré avec `schema()` / `t` (sans décorateurs) : compatible esbuild/tsx sans option TypeScript spéciale.
- Serveur sur `@colyseus/core` + `@colyseus/ws-transport` plutôt que le méta-paquet `colyseus` (image bien plus légère).
- TypeScript 5.9 (stable) plutôt que la 7.x native, pour la compatibilité de l'outillage.
- Un seul processus, presence locale : pas de mise à l'échelle horizontale (inutile pour du 1v1 auto-hébergé).

**Contenu et droits**

- Noms, chiffres, visuels et sons sont **originaux** : on reprend les mécaniques du genre, pas le contenu d'un jeu
  existant ([docs/reference-analysis.md](docs/reference-analysis.md)).
- Musique : le jeu joue en boucle `client/src/assets/files/music/battle.(ogg|mp3)` pendant la partie. **Aucune piste
  n'est fournie** : une musique extraite de YouTube ou d'un autre jeu ne peut pas être redistribuée dans un dépôt
  public. Déposez une piste dont vous avez les droits (composition, CC0/CC-BY, licence achetée), ou montez-la dans
  le conteneur pour un usage privé ([docs/assets.md](docs/assets.md#droits)).
