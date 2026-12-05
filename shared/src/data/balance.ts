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
  turretSlotCosts: [400, 2000, 8000] as const,

  // ── Expérience ────────────────────────────────────────────────────
  startingXp: 0,
  /** XP gagnée par point de dégât infligé (unités ou base). */
  xpPerDamageDealt: 0.5,
  /** XP gagnée par point de dégât subi (unités ou base). */
  xpPerDamageTaken: 0.25,

  // ── Salon ─────────────────────────────────────────────────────────
  /** Compte à rebours avant le début de la partie (s). */
  countdownSeconds: 3,
} as const;

/** Nombre maximal d'emplacements de tourelle par base. */
export const MAX_TURRET_SLOTS = BALANCE.turretSlotCosts.length + 1;
