# Déploiement (homelab : Proxmox + Docker + Caddy)

En production, **un seul processus Node** sert le client statique (build Vite) **et** le WebSocket Colyseus
sur **un seul port** (2567 par défaut).

## Variables d'environnement

| Variable            | Défaut                                             | Rôle                                                                             |
| ------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------- |
| `PORT`              | `2567`                                             | Port HTTP + WebSocket                                                            |
| `CLIENT_DIST`       | `../client/dist` (`/app/client/dist` dans l'image) | Dossier du build client servi en statique (`""` pour désactiver)                 |
| `RECONNECT_SECONDS` | `30`                                               | Fenêtre de reconnexion avant forfait                                             |
| `SIM_SPEED`         | `1`                                                | Pas de simulation par tick (1 = temps réel). **Tests uniquement** (l'e2e : 6)    |
| `VITE_SERVER_URL`   | —                                                  | (build client uniquement) URL du serveur si elle diffère de l'origine de la page |

Voir `.env.example`.

## Image Docker

`Dockerfile` multi-stage :

1. **build** (`node:24-alpine`) : `npm ci` sur tout le monorepo, puis `npm run build` (Vite + esbuild).
2. **deps** : `npm ci --omit=dev --workspace @aow/server` → uniquement les dépendances runtime du serveur (~60 Mo).
3. **runtime** : `node_modules` de prod + `server/dist` + `client/dist`, utilisateur **`node` (non-root)**,
   `HEALTHCHECK` sur `GET /healthz`, `CMD node server/dist/index.js`.

```bash
docker compose up -d --build      # construit et démarre
docker compose logs -f            # journaux
docker compose pull && docker compose up -d --build   # mise à jour après git pull
```

`docker-compose.yml` publie `2567:2567`, redémarre automatiquement, monte le système de fichiers en lecture seule
(`read_only`, `/tmp` en tmpfs) et interdit l'élévation de privilèges.

Sans Docker : `npm ci && npm run build && PORT=2567 npm start`.

### Hôte sans place pour construire

Le build complet demande plus d'un Go (dépendances de dev, cache). Sur une VM au disque serré, on construit l'image
ailleurs (poste de dev) et on la transfère par SSH : seule l'image finale (≈ 330 Mo) arrive sur l'hôte.

```bash
docker build -t age-of-war-versus:latest .
docker save age-of-war-versus:latest | gzip -1 | ssh <hôte> 'gunzip | docker load'
ssh <hôte> 'cd ~/docker/age-of-war && docker compose up -d'
```

Sur l'hôte, le compose référence alors `image: age-of-war-versus:latest` **sans** `build:`. Si Watchtower tourne,
exclure le conteneur (image locale, absente des registres) :

```yaml
    labels:
      com.centurylinklabs.watchtower.enable: "false"
```

Vérifier que le port 2567 de l'hôte est ouvert pour la machine Caddy (pare-feu Proxmox compris).

## Caddy

Les WebSockets passent par `reverse_proxy` **sans configuration particulière** (Caddy gère l'upgrade HTTP/1.1).

```caddyfile
aow.example.com {
	encode zstd gzip
	reverse_proxy 192.168.1.50:2567
}
```

- Remplacer `192.168.1.50` par l'IP de la VM/LXC Docker, ou par `age-of-war-versus:2567` si Caddy est dans
  le même réseau Docker (supprimer alors la section `ports` du compose).
- Le client se connecte à la même origine que la page (`https://aow.example.com` → `wss://aow.example.com`) :
  aucun port ni chemin supplémentaire à exposer.
- Les routes `/matchmake/*` (HTTP) et le WebSocket du salon passent par le même bloc.

## Authelia

Si Authelia protège vos sous-domaines (`forward_auth` dans un snippet Caddy), votre adversaire n'a probablement
pas de compte : prévoyez une **règle bypass** pour ce sous-domaine (le jeu n'a pas de données sensibles ;
l'accès à une partie exige de connaître son code).

```yaml
# configuration.yml d'Authelia
access_control:
  rules:
    - domain: aow.example.com
      policy: bypass
```

Placez cette règle **avant** les règles génériques (`*.example.com`). Alternative : ne pas importer le snippet
`forward_auth` dans le bloc Caddy de ce sous-domaine.

## Exploitation

- **Healthcheck** : `GET /healthz` → `{"status":"ok"}`.
- **État** : en mémoire, dans un seul processus (presence locale Colyseus). Un redémarrage termine les parties en cours.
  Pas de mise à l'échelle horizontale prévue (inutile pour du 1v1 auto-hébergé).
- **Ressources** : quelques dizaines de Mo de RAM ; CPU négligeable (20 ticks/s par salon actif).
- **Arrêt** : `SIGTERM` (envoyé par `docker stop`) déclenche l'arrêt propre de Colyseus.
