/**
 * Mini moteur de synthèse hors ligne (mono, 44,1 kHz, Float32) pour fabriquer les bruitages.
 * Tout est déterministe (générateur pseudo-aléatoire à graine) : relancer le script redonne
 * exactement les mêmes fichiers.
 */

export const SR = 44_100;
export type Buf = Float32Array;

export const seconds = (s: number) => Math.max(1, Math.round(s * SR));
export const buffer = (s: number): Buf => new Float32Array(seconds(s));

/** Fondu de sortie (évite le « clic » d'une couche coupée alors qu'elle résonne encore). */
export function fadeTail(b: Buf, dur = 0.03): Buf {
  const n = Math.min(b.length, seconds(dur));
  for (let i = 0; i < n; i++) {
    const k = b.length - 1 - i;
    b[k] = (b[k] ?? 0) * (i / n) ** 2;
  }
  return b;
}

/** PRNG mulberry32. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Valeur dépendant du temps : constante ou fonction de t (secondes depuis le début du son). */
export type Param = number | ((t: number) => number);
const at = (p: Param, t: number) => (typeof p === "number" ? p : p(t));

/** Rampe exponentielle de a vers b en `dur` secondes (puis tient b). */
export const expRamp =
  (a: number, b: number, dur: number) =>
  (t: number): number =>
    t >= dur ? b : a * (b / a) ** (t / dur);
/** Rampe linéaire. */
export const linRamp =
  (a: number, b: number, dur: number) =>
  (t: number): number =>
    t >= dur ? b : a + (b - a) * (t / dur);

// ---------------------------------------------------------------- enveloppes

/** Attaque linéaire puis décroissance exponentielle (constante de temps `decay`). */
export function adEnv(attack: number, decay: number): (t: number) => number {
  return (t) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));
}

/** Attaque, maintien, relâchement (pour les notes). */
export function ahrEnv(attack: number, hold: number, release: number): (t: number) => number {
  return (t) => {
    if (t < attack) return t / attack;
    if (t < attack + hold) return 1;
    return Math.exp(-(t - attack - hold) / release);
  };
}

export function applyEnv(b: Buf, env: (t: number) => number): Buf {
  for (let i = 0; i < b.length; i++) b[i] = (b[i] ?? 0) * env(i / SR);
  return fadeTail(b, 0.02);
}

// ---------------------------------------------------------------- sources

export type Wave = "sine" | "saw" | "square" | "triangle";

/** PolyBLEP : adoucit les discontinuités des ondes en dent de scie / carrée (moins de repliement). */
function blep(t: number, dt: number): number {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

export interface OscOptions {
  wave?: Wave;
  freq: Param;
  dur: number;
  /** Modulation de fréquence : fréquence du modulant (ratio de la porteuse) et indice. */
  fm?: { ratio: number; index: Param };
  vibrato?: { rate: number; depth: number };
  phase?: number;
}

export function osc(o: OscOptions): Buf {
  const b = buffer(o.dur);
  let phase = o.phase ?? 0;
  let modPhase = 0;
  const wave = o.wave ?? "sine";
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    let f = at(o.freq, t);
    if (o.vibrato) f *= 1 + o.vibrato.depth * Math.sin(2 * Math.PI * o.vibrato.rate * t);
    if (o.fm) {
      modPhase += (f * o.fm.ratio) / SR;
      f += at(o.fm.index, t) * f * o.fm.ratio * Math.sin(2 * Math.PI * modPhase);
    }
    const dt = Math.abs(f) / SR;
    phase += f / SR;
    phase -= Math.floor(phase);
    let v: number;
    switch (wave) {
      case "saw":
        v = 2 * phase - 1 - blep(phase, dt);
        break;
      case "square":
        v = (phase < 0.5 ? 1 : -1) + blep(phase, dt) - blep((phase + 0.5) % 1, dt);
        break;
      case "triangle":
        v = 1 - 4 * Math.abs(phase - 0.5);
        break;
      default:
        v = Math.sin(2 * Math.PI * phase);
    }
    b[i] = v;
  }
  return fadeTail(b);
}

/** Plusieurs voix légèrement désaccordées (son large, « supersaw »). */
export function unison(o: OscOptions, voices: number, detune: number, seed = 1): Buf {
  const r = rng(seed);
  const out = buffer(o.dur);
  for (let v = 0; v < voices; v++) {
    const spread = voices === 1 ? 0 : (v / (voices - 1)) * 2 - 1;
    const ratio = 1 + spread * detune;
    const voice = osc({
      ...o,
      freq: (t) => at(o.freq, t) * ratio,
      phase: r(),
    });
    mix(out, voice, 0, 1 / Math.sqrt(voices));
  }
  return out;
}

export function noise(dur: number, seed: number, color: "white" | "pink" | "brown" = "white"): Buf {
  const r = rng(seed);
  const b = buffer(dur);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let last = 0;
  for (let i = 0; i < b.length; i++) {
    const w = r() * 2 - 1;
    if (color === "pink") {
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      b[i] = (b0 + b1 + b2 + w * 0.1848) * 0.25;
    } else if (color === "brown") {
      last = (last + 0.02 * w) / 1.02;
      b[i] = last * 3.5;
    } else b[i] = w;
  }
  return fadeTail(b);
}

/** Corde pincée (Karplus-Strong) : arcs, arbalètes. */
export function pluck(freq: number, dur: number, seed: number, damping = 0.996, bright = 0.5): Buf {
  const r = rng(seed);
  const n = Math.max(2, Math.round(SR / freq));
  const line = new Float32Array(n);
  for (let i = 0; i < n; i++) line[i] = r() * 2 - 1;
  const b = buffer(dur);
  let idx = 0;
  for (let i = 0; i < b.length; i++) {
    const cur = line[idx] ?? 0;
    const next = line[(idx + 1) % n] ?? 0;
    const v = damping * (bright * cur + (1 - bright) * 0.5 * (cur + next));
    line[idx] = v;
    b[i] = cur;
    idx = (idx + 1) % n;
  }
  return fadeTail(b);
}

/**
 * Synthèse modale : somme de sinusoïdes amorties (métal, bois, cloches). `modes` donne
 * [ratio de fréquence, amplitude, durée de décroissance en s].
 */
export function modal(
  base: number,
  modes: readonly (readonly [number, number, number])[],
  dur: number,
  seed = 1,
): Buf {
  const r = rng(seed);
  const b = buffer(dur);
  for (const [ratio, amp, decay] of modes) {
    const f = base * ratio * (1 + (r() - 0.5) * 0.004);
    const ph = r() * Math.PI * 2;
    for (let i = 0; i < b.length; i++) {
      const t = i / SR;
      b[i] = (b[i] ?? 0) + amp * Math.sin(2 * Math.PI * f * t + ph) * Math.exp(-t / decay);
    }
  }
  return fadeTail(b);
}

/** Courte impulsion de bruit très aiguë : l'attaque qui donne du « claquant » à un impact. */
export function click(dur: number, seed: number, cutoff = 3000): Buf {
  const b = noise(dur, seed);
  highpass(b, cutoff, 0.7);
  return applyEnv(b, adEnv(0.0005, dur / 4));
}

// ---------------------------------------------------------------- filtres

type FilterType = "lowpass" | "highpass" | "bandpass" | "peak";

/** Biquad (RBJ) à fréquence de coupure éventuellement variable dans le temps. */
export function biquad(
  b: Buf,
  type: FilterType,
  freq: Param,
  q: Param = Math.SQRT1_2,
  gainDb = 0,
): Buf {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let a1 = 0;
  let a2 = 0;
  for (let i = 0; i < b.length; i++) {
    if (i % 16 === 0) {
      const t = i / SR;
      const f = Math.min(SR * 0.45, Math.max(20, at(freq, t)));
      const w = (2 * Math.PI * f) / SR;
      const cos = Math.cos(w);
      const alpha = Math.sin(w) / (2 * at(q, t));
      let a0: number;
      switch (type) {
        case "lowpass":
          b0 = (1 - cos) / 2;
          b1 = 1 - cos;
          b2 = b0;
          a0 = 1 + alpha;
          a1 = -2 * cos;
          a2 = 1 - alpha;
          break;
        case "highpass":
          b0 = (1 + cos) / 2;
          b1 = -(1 + cos);
          b2 = b0;
          a0 = 1 + alpha;
          a1 = -2 * cos;
          a2 = 1 - alpha;
          break;
        case "bandpass":
          b0 = alpha;
          b1 = 0;
          b2 = -alpha;
          a0 = 1 + alpha;
          a1 = -2 * cos;
          a2 = 1 - alpha;
          break;
        default: {
          const A = 10 ** (gainDb / 40);
          b0 = 1 + alpha * A;
          b1 = -2 * cos;
          b2 = 1 - alpha * A;
          a0 = 1 + alpha / A;
          a1 = -2 * cos;
          a2 = 1 - alpha / A;
        }
      }
      b0 /= a0;
      b1 /= a0;
      b2 /= a0;
      a1 /= a0;
      a2 /= a0;
    }
    const x = b[i] ?? 0;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    b[i] = y;
  }
  return b;
}

export const lowpass = (b: Buf, f: Param, q: Param = Math.SQRT1_2) => biquad(b, "lowpass", f, q);
export const highpass = (b: Buf, f: Param, q: Param = Math.SQRT1_2) => biquad(b, "highpass", f, q);
export const bandpass = (b: Buf, f: Param, q: Param = 1) => biquad(b, "bandpass", f, q);
export const peak = (b: Buf, f: number, q: number, db: number) => biquad(b, "peak", f, q, db);

/** Saturation douce (tanh) : densité et chaleur. */
export function saturate(b: Buf, drive: number): Buf {
  const norm = Math.tanh(drive);
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh((b[i] ?? 0) * drive) / norm;
  return b;
}

/** Réverbération de type Freeverb (8 filtres en peigne + 4 passe-tout), sortie humide seule. */
export function reverb(b: Buf, opts: { size?: number; damp?: number; tail?: number } = {}): Buf {
  const size = opts.size ?? 0.84;
  const damp = opts.damp ?? 0.35;
  const out = new Float32Array(b.length + seconds(opts.tail ?? 1.2));
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((n) => ({
    buf: new Float32Array(n),
    idx: 0,
    store: 0,
  }));
  const allpasses = [556, 441, 341, 225].map((n) => ({ buf: new Float32Array(n), idx: 0 }));
  for (let i = 0; i < out.length; i++) {
    const input = (b[i] ?? 0) * 0.015;
    let acc = 0;
    for (const c of combs) {
      const y = c.buf[c.idx] ?? 0;
      c.store = y * (1 - damp) + c.store * damp;
      c.buf[c.idx] = input + c.store * size;
      c.idx = (c.idx + 1) % c.buf.length;
      acc += y;
    }
    for (const a of allpasses) {
      const y = a.buf[a.idx] ?? 0;
      a.buf[a.idx] = acc + y * 0.5;
      a.idx = (a.idx + 1) % a.buf.length;
      acc = y - acc;
    }
    out[i] = acc;
  }
  return out;
}

// ---------------------------------------------------------------- mixage

/** Ajoute `src` dans `dst` à partir de `offset` secondes (agrandit si nécessaire). */
export function mix(dst: Buf, src: Buf, offset = 0, gain = 1): Buf {
  const start = Math.round(offset * SR);
  const n = Math.min(src.length, dst.length - start);
  for (let i = 0; i < n; i++) dst[start + i] = (dst[start + i] ?? 0) + (src[i] ?? 0) * gain;
  return dst;
}

/** Superpose des couches [buffer, décalage s, gain] dans un buffer assez long pour toutes. */
export function layer(...parts: (readonly [Buf, number, number])[]): Buf {
  const len = Math.max(...parts.map(([b, off]) => b.length + Math.round(off * SR)));
  const out = new Float32Array(len);
  for (const [b, off, gain] of parts) mix(out, b, off, gain);
  return out;
}

/** Ajoute de la réverbération à un son (mélange sec / humide). */
export function withReverb(b: Buf, wet: number, opts?: Parameters<typeof reverb>[1]): Buf {
  const rev = reverb(b, opts);
  const out = new Float32Array(rev.length);
  mix(out, b, 0, 1);
  mix(out, rev, 0, wet);
  return out;
}

export function gain(b: Buf, g: number): Buf {
  for (let i = 0; i < b.length; i++) b[i] = (b[i] ?? 0) * g;
  return b;
}

/**
 * Finalisation : retire le continu, coupe le silence final, fondu de sortie de 10 ms,
 * normalise au pic visé (dBFS).
 */
export function finalize(b: Buf, peakDb = -1): Buf {
  let mean = 0;
  for (const v of b) mean += v;
  mean /= b.length || 1;
  let max = 0;
  for (let i = 0; i < b.length; i++) {
    const v = (b[i] ?? 0) - mean;
    b[i] = v;
    max = Math.max(max, Math.abs(v));
  }
  if (max === 0) return b;
  // Silence final (sous -60 dB du pic).
  let end = b.length;
  const floor = max * 0.001;
  while (end > 1 && Math.abs(b[end - 1] ?? 0) < floor) end--;
  const out = b.slice(0, Math.min(b.length, end + seconds(0.01)));
  const fade = Math.min(out.length, seconds(0.01));
  for (let i = 0; i < fade; i++) {
    const k = out.length - 1 - i;
    out[k] = (out[k] ?? 0) * (i / fade);
  }
  const target = 10 ** (peakDb / 20);
  return gain(out, target / max);
}

/** Encode en WAV PCM 16 bits mono. */
export function toWav(b: Buf): Uint8Array {
  const data = new DataView(new ArrayBuffer(44 + b.length * 2));
  const str = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i));
  };
  str(0, "RIFF");
  data.setUint32(4, 36 + b.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, SR, true);
  data.setUint32(28, SR * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  str(36, "data");
  data.setUint32(40, b.length * 2, true);
  for (let i = 0; i < b.length; i++) {
    const v = Math.max(-1, Math.min(1, b[i] ?? 0));
    data.setInt16(44 + i * 2, Math.round(v * 32767), true);
  }
  return new Uint8Array(data.buffer);
}
