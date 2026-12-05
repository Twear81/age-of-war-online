/**
 * Résolution des assets par convention de nommage (voir docs/assets.md). Fonctions pures : on leur
 * passe la liste des fichiers réellement présents, elles disent quoi charger. Un asset absent n'est
 * jamais demandé au serveur : le rendu retombe sur les formes géométriques, le son sur le silence.
 */

/** Chemin relatif à `client/src/assets/files/` → URL servie (fournie par Vite). */
export type FileMap = Readonly<Record<string, string>>;

const IMAGE_EXT = ["webp", "png"] as const;
/** Ordre de préférence des formats audio (le navigateur prend le premier qu'il sait lire). */
const AUDIO_EXT = ["ogg", "mp3", "m4a", "wav"] as const;

export interface ImageAsset {
  key: string;
  url: string;
  /** JSON Aseprite (export « Array », avec tags) : l'image est alors une planche animée. */
  atlasUrl?: string;
}

export interface AudioAsset {
  key: string;
  urls: string[];
}

export interface AssetManifest {
  images: ImageAsset[];
  audio: AudioAsset[];
}

/** Clés de texture / de son utilisées par le rendu et l'audio. */
export const assetKey = {
  unit: (unitId: string) => `unit:${unitId}`,
  turret: (turretId: string) => `turret:${turretId}`,
  base: (ageId: string) => `base:${ageId}`,
  background: (ageId: string) => `bg:${ageId}`,
  projectile: (id: string) => `projectile:${id}`,
  portrait: (id: string) => `portrait:${id}`,
  music: (id: string) => `music:${id}`,
  sfx: (id: string) => `sfx:${id}`,
};

/** Dossiers d'images → fabrique de clé. */
const IMAGE_FOLDERS: Record<string, (name: string) => string> = {
  units: assetKey.unit,
  turrets: assetKey.turret,
  bases: assetKey.base,
  backgrounds: assetKey.background,
  projectiles: assetKey.projectile,
  portraits: assetKey.portrait,
};

const AUDIO_FOLDERS: Record<string, (name: string) => string> = {
  music: assetKey.music,
  sfx: assetKey.sfx,
};

function split(path: string): { folder: string; name: string; ext: string } | null {
  const match = /^([a-z]+)\/([A-Za-z0-9_-]+)\.([a-z0-9]+)$/.exec(path);
  if (!match) return null;
  const [, folder = "", name = "", ext = ""] = match;
  return { folder, name, ext: ext.toLowerCase() };
}

/** Construit le manifeste à partir des fichiers présents. Les chemins non conformes sont ignorés. */
export function resolveAssets(files: FileMap): AssetManifest {
  const images = new Map<string, ImageAsset>();
  const audio = new Map<string, { key: string; byExt: Map<string, string> }>();

  for (const [path, url] of Object.entries(files)) {
    const parts = split(path);
    if (!parts) continue;
    const imageKey = IMAGE_FOLDERS[parts.folder];
    if (imageKey && (IMAGE_EXT as readonly string[]).includes(parts.ext)) {
      const key = imageKey(parts.name);
      const existing = images.get(key);
      // webp prioritaire sur png si les deux existent
      if (!existing || parts.ext === "webp") images.set(key, { key, url });
      continue;
    }
    const audioKey = AUDIO_FOLDERS[parts.folder];
    if (audioKey && (AUDIO_EXT as readonly string[]).includes(parts.ext)) {
      const key = audioKey(parts.name);
      const entry = audio.get(key) ?? { key, byExt: new Map<string, string>() };
      entry.byExt.set(parts.ext, url);
      audio.set(key, entry);
    }
  }

  // Les JSON Aseprite s'attachent à l'image du même nom.
  for (const [path, url] of Object.entries(files)) {
    const parts = split(path);
    if (parts?.ext !== "json") continue;
    const imageKey = IMAGE_FOLDERS[parts.folder];
    const image = imageKey ? images.get(imageKey(parts.name)) : undefined;
    if (image) image.atlasUrl = url;
  }

  return {
    images: [...images.values()].sort((a, b) => a.key.localeCompare(b.key)),
    audio: [...audio.values()]
      .map(({ key, byExt }) => ({
        key,
        urls: AUDIO_EXT.flatMap((ext) => {
          const url = byExt.get(ext);
          return url ? [url] : [];
        }),
      }))
      .sort((a, b) => a.key.localeCompare(b.key)),
  };
}
