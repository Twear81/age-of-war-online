import type { UnitRole } from "./types";

/** Constantes globales d'équilibrage et de géométrie du terrain. */
export const BALANCE = {
  /** Fréquence de simulation du serveur. */
  tickRate: 20,

  // ── Terrain (unités de monde, axe X uniquement) ───────────────────
  /** Longueur du terrain (un écran et un tiers : la caméra défile un peu, les combats arrivent vite). */
  fieldWidth: 1700,
  /** Position X du centre de la base de chaque joueur [joueur 0, joueur 1]. */
  baseX: [80, 1620] as const,
  /** Largeur d'une base. */
  baseWidth: 90,
  /** Distance entre le centre de la base et le point d'apparition des unités. */
  spawnOffset: 64,
  /** Espace minimal entre deux unités alliées (bord à bord). */
  allyGap: 4,

  // ── Économie ──────────────────────────────────────────────────────
  startingGold: 175,
  /** Taille maximale de la file de production. */
  maxQueueSize: 5,
  /** Part du prix rendue quand on annule une unité de la file (même en cours de production). */
  cancelRefundRatio: 1,
  /** Part du prix rendue à la revente d'une tourelle. */
  turretSellRatio: 0.5,
  /**
   * Emplacements de tourelle : le premier est offert, les suivants s'achètent dans l'ordre
   * à ces prix. Le nombre maximal d'emplacements vaut donc `turretSlotCosts.length + 1`.
   */
  turretSlotCosts: [600, 3000, 12_000] as const,
  /**
   * Nombre maximal d'unités d'un joueur sur le terrain : au-delà, la production attend
   * (la file continue de se remplir). Empêche d'empiler une armée derrière ses tourelles.
   */
  maxUnitsOnField: 10,
  /** Or gagné par point de dégât que vos unités infligent à la base adverse. */
  baseDamageGold: 0.4,
  /**
   * Bonus de revenu passif (proportion) tant que votre unité la plus avancée a franchi
   * le milieu du terrain : tenir le terrain adverse rapporte.
   */
  frontIncomeBonus: 0.5,

  // ── Expérience ────────────────────────────────────────────────────
  startingXp: 0,
  /** XP gagnée par point de dégât infligé (unités ou base). */
  xpPerDamageDealt: 0.5,
  /** XP gagnée par point de dégât subi (0 : encaisser ne fait plus progresser). */
  xpPerDamageTaken: 0,

  // ── Combat ────────────────────────────────────────────────────────
  /**
   * Contres entre rôles : multiplicateur de dégâts [rôle de l'attaquant][rôle de la cible].
   * Mêlée > lourd, distance > mêlée, lourd > distance (absent = ×1).
   */
  roleCounters: {
    melee: { heavy: 1.5 },
    ranged: { melee: 1.5 },
    heavy: { ranged: 1.5 },
  } as Readonly<Partial<Record<UnitRole, Readonly<Partial<Record<UnitRole, number>>>>>>,
  /** Les unités lourdes éclaboussent : part des dégâts infligée aux autres ennemis proches de la cible. */
  heavySplashRatio: 0.4,
  /** Distance (bord à bord) autour de la cible dans laquelle l'éclaboussure touche. */
  heavySplashRadius: 40,

  // ── Attaque spéciale ──────────────────────────────────────────────
  /**
   * La zone de l'attaque spéciale commence à cette distance en arrière de l'ennemi le plus
   * avancé (côté de votre base) et s'étend vers la base adverse sur la largeur de l'attaque.
   */
  specialZoneLead: 100,

  // ── Salon ─────────────────────────────────────────────────────────
  /** Compte à rebours avant le début de la partie (s). */
  countdownSeconds: 3,
} as const;

/** Nombre maximal d'emplacements de tourelle par base. */
export const MAX_TURRET_SLOTS = BALANCE.turretSlotCosts.length + 1;
