import { effect } from "@preact/signals";
import type Phaser from "phaser";
import { effectiveVolume } from "../app/settings";
import { assetKey } from "../assets/resolve";

/**
 * Bruitages déclenchés par le jeu. Chaque clé correspond à un fichier `sfx/<clé>.(ogg|mp3|wav)`
 * (voir docs/assets.md) ; un fichier absent = silence.
 */
export const SFX = {
  spawn: "spawn",
  melee: "hit-melee",
  shot: "shot",
  turretShot: "turret-shot",
  death: "death",
  baseHit: "base-hit",
  evolve: "evolve",
  turretBuild: "turret-build",
  turretSell: "turret-sell",
  special: "special",
  specialHit: "special-hit",
  victory: "victory",
  defeat: "defeat",
  reject: "reject",
} as const;
export type SfxId = (typeof SFX)[keyof typeof SFX];

/** Intervalle minimal entre deux lectures d'un même bruitage (évite la saturation en bataille). */
const MIN_INTERVAL_MS = 70;
/** Nombre maximal d'instances simultanées d'un même bruitage. */
const MAX_VOICES = 4;
/** Variation aléatoire de vitesse de lecture (±5 %) : purement cosmétique, hors simulation. */
const PITCH_VARIATION = 0.05;

export interface PlayOptions {
  /** Multiplicateur de volume (0–1), ex. atténuation hors écran. */
  volume?: number;
  /** Panoramique stéréo, -1 (gauche) à 1 (droite). */
  pan?: number;
  /** false : pas de variation de hauteur (jingles, interface). */
  vary?: boolean;
}

/**
 * Musique et bruitages d'une partie, branchés sur le gestionnaire de sons de Phaser
 * (déverrouillage audio du navigateur, formats, boucle). Les volumes suivent les réglages.
 */
export class AudioManager {
  private music: Phaser.Sound.BaseSound | null = null;
  private readonly lastPlayed = new Map<string, number>();
  private readonly voices = new Map<string, number>();
  private readonly disposeEffect: () => void;

  constructor(private readonly sound: Phaser.Sound.BaseSoundManager) {
    this.disposeEffect = effect(() => {
      const music = effectiveVolume("music");
      if (this.music && "setVolume" in this.music) {
        (this.music as Phaser.Sound.WebAudioSound).setVolume(music);
      }
    });
  }

  /** Lance la musique `music/<id>` en boucle (sans effet si le fichier n'est pas fourni). */
  playMusic(id: string): void {
    const key = assetKey.music(id);
    if (this.music?.key === key) return;
    this.stopMusic();
    if (!this.has(key)) return;
    this.music = this.sound.add(key, { loop: true, volume: effectiveVolume("music") });
    this.music.play();
  }

  stopMusic(): void {
    this.music?.stop();
    this.music?.destroy();
    this.music = null;
  }

  /**
   * Joue le premier bruitage présent parmi `candidates` (du plus précis au plus général).
   * Chaque lecture varie légèrement en hauteur pour éviter l'effet « répétitif ».
   */
  play(candidates: string | readonly string[], options: PlayOptions = {}): void {
    const volume = effectiveVolume("sfx") * (options.volume ?? 1);
    if (volume <= 0) return;
    const list = typeof candidates === "string" ? [candidates] : candidates;
    const key = list.map((id) => assetKey.sfx(id)).find((k) => this.has(k));
    if (!key) return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(key) ?? 0) < MIN_INTERVAL_MS) return;
    if ((this.voices.get(key) ?? 0) >= MAX_VOICES) return;
    this.lastPlayed.set(key, now);
    const variation = options.vary === false ? 0 : PITCH_VARIATION;
    const instance = this.sound.add(key, {
      volume,
      pan: options.pan ?? 0,
      rate: 1 + (Math.random() * 2 - 1) * variation,
    });
    this.voices.set(key, (this.voices.get(key) ?? 0) + 1);
    instance.once("complete", () => {
      this.voices.set(key, Math.max(0, (this.voices.get(key) ?? 1) - 1));
      instance.destroy();
    });
    instance.play();
  }

  private has(key: string): boolean {
    return this.sound.game.cache.audio.exists(key);
  }

  destroy(): void {
    this.disposeEffect();
    this.stopMusic();
  }
}
