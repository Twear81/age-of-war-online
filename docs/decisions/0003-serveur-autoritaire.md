# ADR-0003 — Serveur autoritaire, client en interpolation

- Statut : Acceptée (2026-12-05)

## Contexte

Jeu compétitif en 1v1 : la triche (or infini, unités gratuites) doit être impossible, et la latence d'un homelab
est faible. Le gameplay (unités qui marchent lentement) ne demande pas de prédiction côté client.

## Décision

Le serveur exécute seul la simulation à **20 ticks/s**. Le client n'envoie que des **commandes**
(`spawn`, `buyTurret`, `sellTurret`, `evolve`) que le serveur valide via `applyCommand`.
Le client affiche l'état avec un retard volontaire (~100 ms) et **interpole** les positions entre deux états reçus.

## Conséquences

- Aucune prédiction ni réconciliation à maintenir ; le client est un « terminal d'affichage ».
- Une commande met ~1 RTT à produire un effet visible (acceptable : la production d'unités a déjà un délai).
- Les refus sont renvoyés au client (`commandRejected`) pour un retour visuel.
