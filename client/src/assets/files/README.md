# Assets du jeu

Déposez ici sprites, sons et musique en suivant les conventions de [docs/assets.md](../../../../docs/assets.md) :

```
units/<idUnité>.png (+ .json Aseprite)    music/battle.ogg (+ .mp3)   ← musique de partie, en boucle
turrets/<idTourelle>.png                  sfx/<clé>.ogg               ← bruitages (spawn, shot, death…)
bases/<idÂge>.png   backgrounds/<idÂge>.png   projectiles/<id>.png   portraits/<id>.png
```

Tout est optionnel : sans fichier, le jeu utilise ses formes géométriques et reste silencieux.
Ne committez que des fichiers dont vous avez les droits de redistribution.
