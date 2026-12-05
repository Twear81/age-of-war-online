/**
 * Tampon d'interpolation des positions : le client affiche le monde avec un léger retard
 * (`delayMs`) et interpole linéairement entre les deux états serveur qui encadrent cet instant.
 * Pur et sans dépendance (testé dans client/test/interpolation.test.ts).
 */
interface Sample {
  t: number;
  x: number;
}

export class InterpolationBuffer {
  private readonly samples = new Map<number, Sample[]>();

  constructor(
    readonly delayMs = 100,
    private readonly maxSamples = 30,
  ) {}

  /** Enregistre la position reçue pour une entité à l'instant local `t` (ms). */
  push(id: number, t: number, x: number): void {
    let list = this.samples.get(id);
    if (!list) {
      list = [];
      this.samples.set(id, list);
    }
    const last = list[list.length - 1];
    if (last && last.t === t) {
      last.x = x;
      return;
    }
    list.push({ t, x });
    if (list.length > this.maxSamples) list.shift();
  }

  /** Position interpolée de l'entité à l'instant de rendu `now - delayMs`. */
  sample(id: number, now: number): number | undefined {
    const list = this.samples.get(id);
    if (!list || list.length === 0) return undefined;
    const t = now - this.delayMs;
    const first = list[0] as Sample;
    if (t <= first.t) return first.x;
    for (let i = list.length - 1; i > 0; i--) {
      const a = list[i - 1] as Sample;
      const b = list[i] as Sample;
      if (t >= a.t) {
        if (t >= b.t) return b.x; // pas d'extrapolation : on reste sur le dernier état connu
        const k = (t - a.t) / (b.t - a.t);
        return a.x + (b.x - a.x) * k;
      }
    }
    return (list[list.length - 1] as Sample).x;
  }

  remove(id: number): void {
    this.samples.delete(id);
  }

  /** Oublie les entités absentes de `aliveIds`. */
  retain(aliveIds: Set<number>): void {
    for (const id of this.samples.keys()) if (!aliveIds.has(id)) this.samples.delete(id);
  }

  clear(): void {
    this.samples.clear();
  }
}
