import type Phaser from "phaser";
import { type AssetManifest, assetKey, type FileMap, resolveAssets } from "./resolve";

/**
 * Fichiers déposés dans `client/src/assets/files/` (convention : docs/assets.md).
 * Vite liste les fichiers présents à la compilation et leur donne une URL versionnée.
 */
const files = import.meta.glob("./files/**/*.{png,webp,json,ogg,mp3,m4a,wav}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const relative: FileMap = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.replace(/^\.\/files\//, ""), url]),
);

export const MANIFEST: AssetManifest = resolveAssets(relative);

const imageKeys = new Set(MANIFEST.images.map((i) => i.key));

/** URL d'une image (portraits de l'interface), ou undefined si l'asset n'a pas été fourni. */
export function imageUrl(key: string): string | undefined {
  return imageKeys.has(key) ? MANIFEST.images.find((i) => i.key === key)?.url : undefined;
}

export function portraitUrl(id: string): string | undefined {
  return imageUrl(assetKey.portrait(id));
}

/** Met en file de chargement Phaser tous les assets présents (les absents ne sont jamais demandés). */
export function queueAssets(load: Phaser.Loader.LoaderPlugin): void {
  for (const image of MANIFEST.images) {
    if (image.key.startsWith("portrait:")) continue; // utilisés par le DOM uniquement
    if (image.atlasUrl) load.aseprite(image.key, image.url, image.atlasUrl);
    else load.image(image.key, image.url);
  }
  for (const sound of MANIFEST.audio) load.audio(sound.key, sound.urls);
}
