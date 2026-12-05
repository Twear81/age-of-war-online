# client — règles locales

- **Aucune simulation qui fasse autorité** : le client lit l'état serveur, l'interpole, et envoie des commandes.
  Il peut lire `@aow/shared/data` pour afficher coûts et noms, jamais pour décider d'un résultat.
- Rendu isolé dans `src/render/` : une vue par type d'entité (base, unité, tourelle). Les scènes ne dessinent pas directement d'entité.
- Référence 1280×720, `Phaser.Scale.FIT`.
- Chaque action a un **bouton cliquable** ET un raccourci clavier ; aucune info indispensable au survol uniquement.
- Textes d'interface en français.
