import { effect, signal } from "@preact/signals";

/** Réglages du joueur, mémorisés dans le navigateur (simple confort : tout marche sans stockage). */
export interface Settings {
  musicVolume: number;
  sfxVolume: number;
  musicMuted: boolean;
  sfxMuted: boolean;
}

const KEY = "aow:settings";
const DEFAULTS: Settings = { musicVolume: 0.5, sfxVolume: 0.7, musicMuted: false, sfxMuted: false };

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULTS, ...parsed };
  } catch {
    return DEFAULTS;
  }
}

export const settings = signal<Settings>(load());

effect(() => {
  const value = settings.value;
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // stockage indisponible : réglages limités à la session
  }
});

export function updateSettings(patch: Partial<Settings>): void {
  settings.value = { ...settings.value, ...patch };
}

/** Volume effectif (0 si coupé). */
export function effectiveVolume(kind: "music" | "sfx"): number {
  const s = settings.value;
  return kind === "music" ? (s.musicMuted ? 0 : s.musicVolume) : s.sfxMuted ? 0 : s.sfxVolume;
}
