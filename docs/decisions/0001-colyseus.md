# ADR-0001 — Colyseus 0.18 pour le multijoueur

- Statut : Acceptée (2026-12-05)

## Contexte

Le jeu est un 1v1 en ligne, auto-hébergé sur un homelab. Il faut des salons privés, une synchronisation
d'état efficace, la reconnexion, et un seul port derrière Caddy. On ne veut pas écrire la couche réseau à la main.

## Décision

Utiliser **Colyseus 0.18** côté serveur (`colyseus`, `@colyseus/schema` v5) et `@colyseus/sdk` côté client.
Le schéma d'état est déclaré avec l'API `schema()` / `t` (sans décorateurs). La boucle utilise `setFixedTimestep`.
La reconnexion repose sur `onDrop` + `allowReconnection`.

## Conséquences

- Synchronisation delta binaire et reconnexion fournies par le framework.
- Le serveur Node sert aussi le client statique via l'option `express` de `defineServer` : un seul port.
- Dépendance à un framework dont les API changent entre versions mineures : on fige `^0.18` et on documente le protocole.
- Le schéma Colyseus est une **projection** de l'état de simulation, pas l'état lui-même (voir ADR-0002).
