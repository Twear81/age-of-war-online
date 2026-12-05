/**
 * Points d'ancrage des éléments animés du décor (en px du décor, qui fait la taille du monde).
 * Partagés par le générateur d'images (`scripts/assets/art/backgrounds.ts`), qui dessine la partie
 * fixe (cratère, tour du moulin…), et par le client (`views/Ambience.ts`), qui anime le reste
 * (fumée, ailes, bannière…). Aucune dépendance : importable des deux côtés.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Windmill extends Point {
  /** Longueur d'une aile. */
  radius: number;
}

export interface AgeAnchors {
  /** Bande de ciel où dérivent les nuages [haut, bas]. */
  cloudBand: readonly [number, number];
  /** Bande de ciel des oiseaux / ptérosaures [haut, bas] (absent : pas d'oiseaux). */
  birdBand?: readonly [number, number];
  /** Cratères de volcan : fumée, lueur de lave et braises. */
  craters?: readonly Point[];
  /** Moulins : centre du moyeu et longueur des ailes (les ailes tournent). */
  windmills?: readonly Windmill[];
  /** Colonnes de fumée (cheminées, ruines en feu). */
  smokes?: readonly Point[];
  /** Mât d'une bannière qui flotte (point d'attache en haut du mât). */
  banners?: readonly Point[];
  /** Projecteurs balayant le ciel (pied du faisceau). */
  searchlights?: readonly Point[];
  /** Balises clignotantes. */
  beacons?: readonly Point[];
}

export const SCENERY_ANCHORS: Readonly<Record<string, AgeAnchors>> = {
  prehistory: {
    cloudBand: [36, 120],
    birdBand: [70, 200],
    craters: [
      { x: 360, y: 236 },
      { x: 1290, y: 160 },
    ],
  },
  medieval: {
    cloudBand: [40, 190],
    birdBand: [80, 230],
    windmills: [{ x: 1470, y: 404, radius: 50 }],
    smokes: [
      { x: 1006, y: 352 },
      { x: 268, y: 470 },
    ],
    banners: [
      { x: 963, y: 268 },
      { x: 1093, y: 268 },
    ],
  },
  renaissance: {
    cloudBand: [40, 180],
    birdBand: [90, 230],
    windmills: [
      { x: 300, y: 404, radius: 46 },
      { x: 860, y: 404, radius: 46 },
      { x: 1480, y: 404, radius: 46 },
    ],
  },
  modern: {
    cloudBand: [30, 170],
    birdBand: [70, 170],
    smokes: [
      { x: 230, y: 420 },
      { x: 760, y: 380 },
      { x: 1180, y: 410 },
      { x: 1560, y: 400 },
    ],
    searchlights: [
      { x: 520, y: 520 },
      { x: 1350, y: 520 },
    ],
  },
  future: {
    cloudBand: [0, 0],
    beacons: [
      { x: 180, y: 170 },
      { x: 640, y: 150 },
      { x: 1060, y: 190 },
      { x: 1560, y: 160 },
    ],
  },
};
