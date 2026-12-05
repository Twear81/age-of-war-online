/**
 * Recettes des bruitages. Chaque son est une superposition de couches courtes :
 * attaque (clic), corps (grave), matière (bois / métal / bruit filtré), queue (réverbération).
 * Palette par âge : bois et pierre → acier et cordes → poudre noire → armes modernes → énergie.
 */
import {
  adEnv,
  ahrEnv,
  applyEnv,
  type Buf,
  bandpass,
  buffer,
  click,
  expRamp,
  finalize,
  gain,
  highpass,
  layer,
  lowpass,
  mix,
  modal,
  noise,
  osc,
  peak,
  pluck,
  saturate,
  unison,
  withReverb,
} from "./dsp";

// ------------------------------------------------------------------ briques

/** Coup sourd : sinus à hauteur descendante (grosse caisse, chute, impact). */
function thump(from: number, to: number, dur: number, decay = dur / 3): Buf {
  return applyEnv(osc({ freq: expRamp(from, to, dur * 0.6), dur }), adEnv(0.002, decay));
}

/** Souffle : bruit passe-bande dont la fréquence suit une courbe (flèches, frondes, vent). */
function whoosh(dur: number, seed: number, f0: number, f1: number, q = 2.5): Buf {
  const b = noise(dur, seed, "pink");
  bandpass(b, (t) => f0 * (f1 / f0) ** Math.sin((Math.PI * t) / dur / 2), q);
  return applyEnv(b, (t) => Math.sin((Math.PI * Math.min(t, dur)) / dur) ** 1.5);
}

/** Bruit qui décroît, filtré passe-bas (explosion, souffle de poudre). */
function blast(dur: number, seed: number, cutoff0: number, cutoff1: number, decay: number): Buf {
  const b = noise(dur, seed, "white");
  lowpass(b, expRamp(cutoff0, cutoff1, dur * 0.8), 0.8);
  return applyEnv(b, adEnv(0.003, decay));
}

/** Débris : petits clics dispersés dans le temps (gravats, terre, pièces métalliques). */
function debris(dur: number, seed: number, count: number, metal = false): Buf {
  const out = buffer(dur + 0.2);
  let s = seed;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < count; i++) {
    const t = r() ** 1.6 * dur;
    const g = (1 - t / dur) * (0.3 + 0.7 * r());
    const piece = metal
      ? modal(
          1800 + r() * 2600,
          [
            [1, 1, 0.03],
            [2.3, 0.5, 0.02],
          ],
          0.08,
          i + seed,
        )
      : click(0.02 + r() * 0.03, seed + i * 7, 600 + r() * 2500);
    mix(out, piece, t, g * (metal ? 0.25 : 0.5));
  }
  return out;
}

/** Note « cuivre » : dents de scie désaccordées, filtre qui s'ouvre à l'attaque, léger vibrato. */
function brass(freq: number, dur: number, seed: number): Buf {
  const b = unison(
    { wave: "saw", freq, dur: dur + 0.4, vibrato: { rate: 5.5, depth: 0.004 } },
    5,
    0.006,
    seed,
  );
  lowpass(b, (t) => 600 + 3200 * Math.exp(-t / 0.25) + 900 * Math.min(1, t / 0.08), 1.2);
  return applyEnv(b, ahrEnv(0.03, dur, 0.18));
}

const N = (semitones: number, root = 261.63) => root * 2 ** (semitones / 12);

// ------------------------------------------------------------------ mêlée

const melee = {
  prehistory: () =>
    layer(
      [thump(150, 55, 0.18, 0.05), 0, 0.9],
      [
        modal(
          390,
          [
            [1, 1, 0.05],
            [2.9, 0.6, 0.035],
            [5.2, 0.3, 0.02],
          ],
          0.15,
          3,
        ),
        0,
        0.5,
      ],
      [click(0.03, 11, 1500), 0, 0.5],
    ),
  medieval: () =>
    withReverb(
      layer(
        [click(0.012, 21, 4000), 0, 0.8],
        [
          modal(
            640,
            [
              [1, 1, 0.22],
              [2.76, 0.7, 0.16],
              [5.4, 0.45, 0.1],
              [8.93, 0.25, 0.06],
              [1.007, 0.6, 0.25],
            ],
            0.45,
            4,
          ),
          0,
          0.42,
        ],
        [thump(180, 80, 0.1, 0.03), 0, 0.4],
      ),
      0.18,
      { tail: 0.5 },
    ),
  renaissance: () =>
    withReverb(
      layer(
        [whoosh(0.09, 31, 1500, 4000, 3), 0, 0.35],
        [click(0.01, 32, 5000), 0.07, 0.7],
        [
          modal(
            980,
            [
              [1, 1, 0.12],
              [2.6, 0.5, 0.08],
              [4.9, 0.3, 0.05],
            ],
            0.3,
            5,
          ),
          0.07,
          0.35,
        ],
        [thump(160, 90, 0.08, 0.025), 0.07, 0.3],
      ),
      0.15,
      { tail: 0.4 },
    ),
  modern: () => {
    const cloth = noise(0.12, 41, "pink");
    bandpass(cloth, 900, 1.2);
    applyEnv(cloth, adEnv(0.004, 0.03));
    return layer(
      [thump(120, 50, 0.16, 0.045), 0, 1],
      [cloth, 0, 0.6],
      [click(0.02, 42, 2000), 0, 0.4],
    );
  },
  future: () => {
    const zap = osc({
      wave: "saw",
      freq: expRamp(900, 160, 0.14),
      dur: 0.16,
      fm: { ratio: 1.5, index: expRamp(4, 0.2, 0.12) },
    });
    lowpass(zap, expRamp(6000, 800, 0.14), 2);
    applyEnv(zap, adEnv(0.002, 0.05));
    const sizzle = noise(0.2, 51);
    bandpass(sizzle, 5200, 1.5);
    applyEnv(sizzle, adEnv(0.002, 0.06));
    return withReverb(
      layer([zap, 0, 0.7], [sizzle, 0, 0.35], [thump(110, 50, 0.12, 0.04), 0, 0.6]),
      0.2,
      { tail: 0.4 },
    );
  },
};

// ------------------------------------------------------------------ tirs d'unités

function powder(seed: number, size: number): Buf {
  return withReverb(
    layer(
      [click(0.015, seed, 2500), 0, 0.9],
      [blast(0.5 * size, seed + 1, 7000, 350, 0.06 * size), 0, 0.9],
      [thump(110, 45, 0.3 * size, 0.07 * size), 0, 0.8],
      [debris(0.25 * size, seed + 2, 10), 0.02, 0.25],
    ),
    0.45,
    { size: 0.86, damp: 0.5, tail: 1.2 * size },
  );
}

const shot = {
  prehistory: () =>
    layer([click(0.012, 61, 2500), 0, 0.5], [whoosh(0.26, 62, 500, 2300, 3), 0.01, 0.9]),
  medieval: () => {
    const string = pluck(98, 0.35, 71, 0.993, 0.6);
    lowpass(string, 2200);
    applyEnv(string, adEnv(0.001, 0.09));
    return layer(
      [string, 0, 0.8],
      [click(0.01, 72, 3000), 0, 0.4],
      [whoosh(0.22, 73, 2500, 5500, 4), 0.03, 0.45],
    );
  },
  renaissance: () => powder(80, 1),
  modern: () =>
    withReverb(
      layer(
        [click(0.008, 91, 1500), 0, 1],
        [
          (() => {
            const body = noise(0.12, 92);
            bandpass(body, 1100, 0.9);
            return applyEnv(body, adEnv(0.001, 0.025));
          })(),
          0,
          0.9,
        ],
        [thump(140, 60, 0.12, 0.03), 0, 0.7],
      ),
      0.38,
      { size: 0.8, damp: 0.6, tail: 0.6 },
    ),
  future: () => {
    const beam = osc({
      freq: expRamp(1900, 220, 0.18),
      dur: 0.22,
      fm: { ratio: 3, index: expRamp(3, 0.1, 0.18) },
    });
    applyEnv(beam, adEnv(0.002, 0.07));
    const sub = thump(90, 45, 0.15, 0.05);
    const air = noise(0.18, 101);
    highpass(air, 6000);
    applyEnv(air, adEnv(0.001, 0.03));
    return withReverb(layer([beam, 0, 0.6], [sub, 0, 0.6], [air, 0, 0.25]), 0.3, { tail: 0.5 });
  },
};

// ------------------------------------------------------------------ tirs de tourelles

const turretShot = {
  prehistory: () =>
    withReverb(
      layer(
        [
          modal(
            170,
            [
              [1, 1, 0.09],
              [2.4, 0.6, 0.06],
              [4.1, 0.3, 0.04],
            ],
            0.2,
            111,
          ),
          0,
          0.7,
        ],
        [thump(130, 60, 0.16, 0.05), 0, 0.6],
        [whoosh(0.35, 112, 300, 1400, 2), 0.04, 0.7],
      ),
      0.2,
      { tail: 0.5 },
    ),
  medieval: () => {
    const string = pluck(65, 0.45, 121, 0.994, 0.65);
    lowpass(string, 1800);
    applyEnv(string, adEnv(0.001, 0.12));
    return withReverb(
      layer(
        [string, 0, 0.8],
        [
          modal(
            210,
            [
              [1, 1, 0.08],
              [2.7, 0.5, 0.05],
            ],
            0.15,
            122,
          ),
          0,
          0.5,
        ],
        [whoosh(0.3, 123, 1200, 4000, 3), 0.03, 0.5],
      ),
      0.2,
      { tail: 0.5 },
    );
  },
  renaissance: () => powder(130, 1.7),
  modern: () =>
    withReverb(
      layer(
        [click(0.01, 141, 1200), 0, 1],
        [blast(0.4, 142, 9000, 500, 0.05), 0, 0.8],
        [thump(100, 40, 0.3, 0.08), 0, 0.9],
      ),
      0.4,
      { size: 0.85, damp: 0.55, tail: 0.9 },
    ),
  future: () => {
    const charge = osc({
      wave: "saw",
      freq: expRamp(140, 70, 0.3),
      dur: 0.35,
      fm: { ratio: 0.5, index: 2 },
    });
    lowpass(charge, expRamp(5000, 400, 0.3), 3);
    applyEnv(charge, adEnv(0.003, 0.1));
    const beam = osc({ freq: expRamp(1200, 300, 0.25), dur: 0.3 });
    applyEnv(beam, adEnv(0.002, 0.08));
    return withReverb(
      layer([charge, 0, 0.7], [beam, 0, 0.4], [thump(80, 35, 0.25, 0.08), 0, 0.8]),
      0.35,
      { tail: 0.7 },
    );
  },
};

// ------------------------------------------------------------------ morts

function bodyFall(seed: number): Buf {
  const dirt = noise(0.3, seed, "pink");
  lowpass(dirt, 1400);
  applyEnv(dirt, adEnv(0.005, 0.07));
  return layer(
    [thump(95, 40, 0.22, 0.06), 0, 1],
    [dirt, 0, 0.6],
    [debris(0.2, seed + 1, 6), 0.02, 0.3],
  );
}

const death = {
  prehistory: () => bodyFall(151),
  medieval: () => layer([bodyFall(161), 0, 1], [debris(0.25, 162, 7, true), 0.01, 0.8]),
  renaissance: () => layer([bodyFall(171), 0, 1], [debris(0.18, 172, 4, true), 0.02, 0.5]),
  modern: () => layer([bodyFall(181), 0, 1], [debris(0.3, 182, 9, true), 0.02, 0.7]),
  future: () => {
    const down = osc({ wave: "saw", freq: expRamp(500, 50, 0.45), dur: 0.5 });
    lowpass(down, expRamp(5000, 200, 0.45), 4);
    applyEnv(down, adEnv(0.003, 0.18));
    const crackle = debris(0.4, 191, 14, true);
    highpass(crackle, 2000);
    return withReverb(
      layer([down, 0, 0.6], [crackle, 0, 0.8], [thump(100, 40, 0.2, 0.05), 0, 0.6]),
      0.25,
      { tail: 0.5 },
    );
  },
};

// ------------------------------------------------------------------ explosions (spéciales, base)

function explosion(seed: number, size = 1, crack = true): Buf {
  const rumble = noise(1.2 * size, seed, "brown");
  lowpass(rumble, 280);
  applyEnv(rumble, adEnv(0.01, 0.35 * size));
  return withReverb(
    layer(
      ...(crack ? ([[click(0.02, seed + 1, 1500), 0, 0.9]] as const) : []),
      [blast(0.9 * size, seed + 2, 6000, 180, 0.12 * size), 0, 1],
      [thump(80, 30, 0.6 * size, 0.18 * size), 0, 1],
      [saturate(rumble, 2), 0, 0.9],
      [debris(0.7 * size, seed + 3, 18), 0.05, 0.35],
    ),
    0.5,
    { size: 0.88, damp: 0.6, tail: 1.6 * size },
  );
}

// ------------------------------------------------------------------ musique d'interface

function chord(notes: number[], at: number, dur: number, seed: number, out: Buf, g = 0.3): void {
  notes.forEach((n, i) => {
    mix(out, brass(n, dur, seed + i), at, g);
  });
}

function timpani(freq: number, dur: number): Buf {
  const b = layer(
    [applyEnv(osc({ freq: expRamp(freq * 1.15, freq, 0.05), dur }), adEnv(0.003, dur / 2.5)), 0, 1],
    [
      modal(
        freq,
        [
          [1.5, 0.4, dur / 4],
          [1.98, 0.25, dur / 5],
        ],
        dur,
        7,
      ),
      0,
      0.6,
    ],
    [click(0.03, 9, 800), 0, 0.3],
  );
  return b;
}

// ------------------------------------------------------------------ catalogue

export const SOUNDS: Record<string, () => Buf> = {};
const add = (key: string, make: () => Buf, peakDb = -1) => {
  SOUNDS[key] = () => finalize(make(), peakDb);
};

const AGES = ["prehistory", "medieval", "renaissance", "modern", "future"] as const;
for (const age of AGES) {
  add(`hit-melee-${age}`, melee[age], -3);
  add(`shot-${age}`, shot[age], -2);
  add(`turret-shot-${age}`, turretShot[age], -2);
  add(`death-${age}`, death[age], -4);
}
// Sons génériques (repli si aucune variante d'âge) : ceux du Médiéval.
add("hit-melee", melee.medieval, -3);
add("shot", shot.medieval, -2);
add("turret-shot", turretShot.medieval, -2);
add("death", death.prehistory, -4);

add("base-hit", () => explosion(201, 0.6), -2);

add(
  "spawn",
  () =>
    withReverb(layer([timpani(98, 0.5), 0, 0.9], [timpani(131, 0.4), 0.11, 0.6]), 0.3, {
      tail: 0.8,
    }),
  -6,
);

add(
  "evolve",
  () => {
    const out = buffer(3);
    // accord qui s'ouvre (fondamentale, quinte, octave, tierce)
    const pad = buffer(2);
    for (const [n, i] of [
      [0, 0],
      [7, 1],
      [12, 2],
      [16, 3],
    ] as const) {
      const v = unison({ wave: "saw", freq: N(n - 12), dur: 2 }, 7, 0.01, 300 + i);
      mix(pad, v, 0, 0.25);
    }
    lowpass(pad, expRamp(300, 7000, 1.4), 1.1);
    applyEnv(pad, ahrEnv(0.5, 0.8, 0.4));
    mix(out, pad, 0, 0.7);
    // arpège scintillant
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => {
      const bell = modal(
        N(n + 12),
        [
          [1, 1, 0.5],
          [2.01, 0.3, 0.3],
          [3.98, 0.15, 0.2],
        ],
        0.8,
        310 + i,
      );
      mix(out, bell, 0.25 + i * 0.09, 0.2);
    });
    mix(out, timpani(65, 1), 1.15, 0.8);
    return withReverb(out, 0.6, { size: 0.9, tail: 1.8 });
  },
  -2,
);

add(
  "turret-build",
  () =>
    withReverb(
      layer(
        [
          modal(
            520,
            [
              [1, 1, 0.06],
              [2.7, 0.6, 0.04],
              [5.1, 0.3, 0.03],
            ],
            0.15,
            401,
          ),
          0,
          0.6,
        ],
        [click(0.02, 402, 2000), 0, 0.5],
        [
          modal(
            560,
            [
              [1, 1, 0.06],
              [2.7, 0.6, 0.04],
              [5.1, 0.3, 0.03],
            ],
            0.15,
            403,
          ),
          0.13,
          0.6,
        ],
        [click(0.02, 404, 2000), 0.13, 0.5],
        [thump(140, 60, 0.25, 0.07), 0.3, 0.9],
        [
          modal(
            330,
            [
              [1, 1, 0.15],
              [2.4, 0.5, 0.1],
              [3.9, 0.3, 0.06],
            ],
            0.4,
            405,
          ),
          0.3,
          0.5,
        ],
      ),
      0.2,
      { tail: 0.6 },
    ),
  -4,
);

add(
  "turret-sell",
  () => {
    const out = buffer(0.8);
    for (let i = 0; i < 7; i++) {
      const coin = modal(
        2400 + ((i * 733) % 1900),
        [
          [1, 1, 0.12],
          [2.32, 0.5, 0.08],
          [3.7, 0.3, 0.05],
        ],
        0.3,
        410 + i,
      );
      mix(out, coin, i * 0.045 + (i % 2) * 0.012, 0.3);
    }
    return withReverb(out, 0.25, { tail: 0.5 });
  },
  -5,
);

add(
  "reject",
  () => {
    const a = applyEnv(osc({ wave: "triangle", freq: 330, dur: 0.1 }), adEnv(0.005, 0.04));
    const b = applyEnv(osc({ wave: "triangle", freq: 247, dur: 0.16 }), adEnv(0.005, 0.06));
    const out = layer([a, 0, 0.6], [b, 0.08, 0.6]);
    return lowpass(out, 2500);
  },
  -10,
);

add(
  "victory",
  () => {
    const out = buffer(3.4);
    const C = 261.63;
    const seq: [number[], number, number][] = [
      [[N(0, C), N(-12, C)], 0, 0.14],
      [[N(4, C), N(-8, C)], 0.16, 0.14],
      [[N(7, C), N(-5, C)], 0.32, 0.14],
      [[N(12, C), N(7, C), N(4, C), N(0, C)], 0.5, 1.4],
    ];
    seq.forEach(([notes, t, d], i) => {
      chord(notes, t, d, 500 + i * 10, out, 0.3);
    });
    mix(out, timpani(65, 1.4), 0.5, 0.9);
    return withReverb(out, 0.55, { size: 0.9, tail: 2 });
  },
  -2,
);

add(
  "defeat",
  () => {
    const out = buffer(3.4);
    const C = 196;
    const seq: [number[], number, number][] = [
      [[N(7, C), N(-5, C)], 0, 0.35],
      [[N(5, C), N(-7, C)], 0.4, 0.35],
      [[N(3, C), N(-9, C)], 0.8, 0.35],
      [[N(0, C), N(-12, C), N(3, C)], 1.2, 1.4],
    ];
    seq.forEach(([notes, t, d], i) => {
      chord(notes, t, d, 600 + i * 10, out, 0.28);
    });
    lowpass(out, 2200);
    mix(out, timpani(49, 1.6), 1.2, 0.9);
    return withReverb(out, 0.55, { size: 0.9, tail: 2 });
  },
  -3,
);

// ------------------------------------------------------------------ attaques spéciales
// `special-<id>` : lancement ; `special-hit-<id>` : chaque salve.

add(
  "special",
  () =>
    withReverb(
      layer([whoosh(0.9, 700, 200, 1800, 1.5), 0, 0.8], [thump(70, 35, 0.6, 0.2), 0.6, 0.8]),
      0.4,
      { tail: 1.2 },
    ),
  -2,
);
add("special-hit", () => explosion(710, 0.8), -2);

add(
  "special-meteorShower",
  () => {
    const roar = noise(1.6, 720, "brown");
    lowpass(roar, expRamp(150, 1600, 1.4), 1.5);
    saturate(roar, 2.5);
    applyEnv(roar, (t) => Math.min(1, t / 1.2) * (t > 1.4 ? Math.exp(-(t - 1.4) / 0.1) : 1));
    const fire = debris(1.4, 721, 40);
    lowpass(fire, 3000);
    return withReverb(layer([roar, 0, 1], [fire, 0.2, 0.4]), 0.35, { tail: 1 });
  },
  -2,
);
add("special-hit-meteorShower", () => explosion(730, 1), -1.5);

add(
  "special-arrowRain",
  () => {
    const out = buffer(1.2);
    for (let i = 0; i < 9; i++) {
      const s = pluck(85 + i * 7, 0.3, 740 + i, 0.992, 0.6);
      lowpass(s, 2000);
      applyEnv(s, adEnv(0.001, 0.08));
      mix(out, s, i * 0.025 + ((i * 37) % 11) * 0.004, 0.25);
    }
    mix(out, whoosh(1, 749, 1500, 5000, 1.5), 0.08, 0.7);
    return withReverb(out, 0.3, { tail: 0.8 });
  },
  -2,
);
add(
  "special-hit-arrowRain",
  () => {
    const out = buffer(0.5);
    for (let i = 0; i < 14; i++) {
      const thunk = modal(
        240 + ((i * 97) % 200),
        [
          [1, 1, 0.03],
          [2.6, 0.4, 0.02],
        ],
        0.06,
        750 + i,
      );
      mix(
        out,
        layer([thunk, 0, 1], [click(0.01, 760 + i, 2500), 0, 0.5]),
        ((i * 53) % 37) / 100,
        0.35,
      );
    }
    return withReverb(out, 0.2, { tail: 0.4 });
  },
  -3,
);

add(
  "special-cannonBarrage",
  () => {
    const out = buffer(1.6);
    [0, 0.22, 0.38].forEach((t, i) => {
      const boom = powder(770 + i * 5, 1.3);
      lowpass(boom, 1500);
      mix(out, boom, t, 0.6);
    });
    return out;
  },
  -2,
);
add(
  "special-hit-cannonBarrage",
  () => layer([whoosh(0.25, 780, 600, 2500, 2), 0, 0.5], [explosion(781, 0.8), 0.2, 1]),
  -1.5,
);

add(
  "special-airStrike",
  () => {
    const jet = noise(2.2, 790, "pink");
    bandpass(jet, expRamp(2500, 700, 2), 0.9);
    const whine = osc({ wave: "saw", freq: expRamp(1800, 900, 2), dur: 2.2 });
    lowpass(whine, 3000);
    const flyby = (t: number) => Math.exp(-(((t - 1.0) / 0.45) ** 2));
    applyEnv(jet, flyby);
    applyEnv(whine, flyby);
    return withReverb(layer([jet, 0, 1], [gain(whine, 0.12), 0, 1]), 0.3, { tail: 1 });
  },
  -2,
);
add(
  "special-hit-airStrike",
  () => layer([whoosh(0.3, 800, 3000, 600, 3), 0, 0.5], [explosion(801, 1.1), 0.25, 1]),
  -1.5,
);

add(
  "special-orbitalLaser",
  () => {
    const charge = osc({
      freq: expRamp(150, 2400, 1.2),
      dur: 1.3,
      vibrato: { rate: 18, depth: 0.03 },
    });
    applyEnv(charge, (t) => (t / 1.3) ** 2);
    const beam = unison({ wave: "saw", freq: 110, dur: 1 }, 6, 0.02, 811);
    lowpass(beam, 2500, 1.5);
    peak(beam, 220, 1, 6);
    applyEnv(beam, ahrEnv(0.01, 0.6, 0.2));
    return withReverb(
      layer([charge, 0, 0.4], [beam, 1.25, 0.7], [thump(60, 30, 0.8, 0.3), 1.25, 0.9]),
      0.4,
      { tail: 1.4 },
    );
  },
  -2,
);
add(
  "special-hit-orbitalLaser",
  () => {
    const zap = osc({
      wave: "saw",
      freq: expRamp(3000, 80, 0.3),
      dur: 0.35,
      fm: { ratio: 2, index: 3 },
    });
    lowpass(zap, expRamp(9000, 500, 0.3), 2);
    applyEnv(zap, adEnv(0.001, 0.1));
    return layer([zap, 0, 0.5], [explosion(821, 0.8, false), 0.02, 1]);
  },
  -1.5,
);

// ------------------------------------------------------------------ sons propres aux unités
// Chaque ère a sa matière sonore (préhistoire : bois, os, cris d'animaux ; médiéval : acier, cordes, cor ;
// renaissance : poudre noire, tambour ; moderne : armes automatiques, moteurs ; futur : énergie). Les
// unités dont le son d'ère ne convient pas (char, couleuvrinier, raptor, méca…) ont leur propre variante :
// `shot-<unitId>` est choisi avant `shot-<ère>` par le client.

/** Bois frappé (massue, catapulte). */
function woodKnock(freq: number, seed: number, decay = 0.05): Buf {
  return modal(
    freq,
    [
      [1, 1, decay],
      [2.8, 0.55, decay * 0.7],
      [5.4, 0.25, decay * 0.4],
    ],
    decay * 4,
    seed,
  );
}

/** Métal qui sonne (armure, lame, coque de char). */
function metalRing(freq: number, seed: number, decay = 0.2): Buf {
  return modal(
    freq,
    [
      [1, 1, decay],
      [2.76, 0.7, decay * 0.75],
      [5.4, 0.45, decay * 0.5],
      [8.93, 0.25, decay * 0.3],
      [1.007, 0.6, decay * 1.1],
    ],
    decay * 2.5,
    seed,
  );
}

/** Grognement / cri synthétique : dents de scie filtrée par deux formants, hauteur glissante. */
function voice(f0: number, f1: number, dur: number, formants: [number, number], seed: number): Buf {
  const src = osc({
    wave: "saw",
    freq: expRamp(f0, f1, dur),
    dur,
    vibrato: { rate: 9, depth: 0.03 },
  });
  const a = bandpass(src.slice(), formants[0], 3);
  const b = bandpass(src.slice(), formants[1], 4);
  const breath = noise(dur, seed, "pink");
  bandpass(breath, formants[1], 2);
  const out = layer([a, 0, 0.9], [b, 0, 0.6], [breath, 0, 0.25]);
  saturate(out, 1.6);
  return applyEnv(out, ahrEnv(0.015, dur * 0.45, dur * 0.25));
}

/** Corde tendue relâchée (arc lourd, arbalète, baliste). */
function twang(freq: number, seed: number, dur = 0.4): Buf {
  const s = pluck(freq, dur, seed, 0.993, 0.62);
  lowpass(s, 2400);
  return applyEnv(s, adEnv(0.001, dur / 4));
}

/** Grincement de bois (bras de catapulte, trébuchet). */
function creak(dur: number, seed: number): Buf {
  const src = osc({ wave: "saw", freq: (t) => 55 + 25 * Math.sin(t * 31), dur });
  bandpass(src, 900, 6);
  const grit = debris(dur, seed, 10);
  return applyEnv(layer([src, 0, 0.5], [grit, 0, 0.4]), ahrEnv(0.03, dur * 0.6, dur * 0.2));
}

/** Rafale de coups de feu. */
function burst(count: number, gap: number, seed: number, one: (seed: number) => Buf): Buf {
  const parts: [Buf, number, number][] = [];
  for (let i = 0; i < count; i++) parts.push([one(seed + i * 3), i * gap, 1 - i * 0.08]);
  return layer(...parts);
}

const rifleCrack = (seed: number) =>
  withReverb(
    layer(
      [click(0.006, seed, 1800), 0, 1],
      [blast(0.12, seed + 1, 7000, 900, 0.018), 0, 0.9],
      [thump(150, 60, 0.1, 0.025), 0, 0.6],
    ),
    0.3,
    { size: 0.78, damp: 0.6, tail: 0.4 },
  );

/** Décharge d'énergie (laser, plasma) : `low` donne le poids. */
function energyShot(f0: number, f1: number, dur: number, low: number, seed: number): Buf {
  const beam = osc({
    wave: "saw",
    freq: expRamp(f0, f1, dur),
    dur,
    fm: { ratio: 1.5, index: expRamp(3, 0.2, dur) },
  });
  lowpass(beam, expRamp(8000, 600, dur), 2);
  applyEnv(beam, adEnv(0.002, dur / 3));
  const sizzle = noise(dur, seed);
  bandpass(sizzle, 5500, 1.5);
  applyEnv(sizzle, adEnv(0.002, dur / 4));
  return withReverb(
    layer([beam, 0, 0.6], [sizzle, 0, 0.3], [thump(low, low / 2.2, dur, dur / 3), 0, 0.8]),
    0.3,
    { tail: 0.6 },
  );
}

/** Mise à feu d'une pièce d'artillerie : détonation grave + onde qui roule. */
function cannonBoom(seed: number, size: number): Buf {
  const boom = powder(seed, size);
  lowpass(boom, 1600);
  const rumble = noise(1.2 * size, seed + 9, "brown");
  lowpass(rumble, 200);
  applyEnv(rumble, adEnv(0.01, 0.4 * size));
  return layer([boom, 0, 1], [thump(70, 25, 0.7 * size, 0.2 * size), 0, 1], [rumble, 0, 0.7]);
}

/** Petit sort : montée scintillante (téléportation du futur). */
function shimmer(seed: number): Buf {
  const sweep = osc({
    freq: expRamp(300, 2400, 0.45),
    dur: 0.5,
    vibrato: { rate: 22, depth: 0.04 },
  });
  applyEnv(sweep, ahrEnv(0.05, 0.25, 0.1));
  const sparkle = debris(0.5, seed, 16, true);
  highpass(sparkle, 3000);
  return withReverb(layer([sweep, 0, 0.35], [sparkle, 0.05, 0.6]), 0.45, { tail: 0.8 });
}

/** Petit tambour à main (préhistoire). */
function handDrum(freq: number, seed: number): Buf {
  return layer(
    [thump(freq * 1.6, freq, 0.3, 0.07), 0, 1],
    [woodKnock(freq * 2.3, seed, 0.03), 0, 0.3],
    [click(0.015, seed + 1, 1200), 0, 0.4],
  );
}

/** Caisse claire (roulements militaires). */
function snare(seed: number): Buf {
  const rattle = noise(0.2, seed);
  bandpass(rattle, 3500, 0.8);
  applyEnv(rattle, adEnv(0.001, 0.05));
  return layer([rattle, 0, 0.8], [thump(220, 150, 0.1, 0.03), 0, 0.6]);
}

const UNIT_SOUNDS: Record<string, () => Buf> = {
  // ── Préhistoire
  "hit-melee-clubman": () =>
    layer(
      [thump(130, 48, 0.2, 0.06), 0, 1],
      [woodKnock(260, 1001, 0.06), 0, 0.7],
      [click(0.02, 1002, 900), 0, 0.5],
    ),
  "hit-melee-dinoRider": () =>
    layer(
      [voice(95, 70, 0.32, [420, 900], 1011), 0, 0.7],
      [click(0.01, 1012, 3000), 0.12, 0.9],
      [woodKnock(1300, 1013, 0.02), 0.12, 0.6],
      [click(0.01, 1014, 3000), 0.17, 0.6],
    ),
  "death-clubman": () =>
    layer([voice(170, 90, 0.28, [650, 1100], 1021), 0, 0.5], [bodyFall(1022), 0.12, 1]),
  "death-slinger": () =>
    layer([voice(210, 110, 0.25, [700, 1200], 1031), 0, 0.45], [bodyFall(1032), 0.1, 1]),
  "death-dinoRider": () =>
    withReverb(
      layer(
        [voice(900, 380, 0.6, [1400, 2600], 1041), 0, 0.7],
        [bodyFall(1042), 0.3, 1.2],
        [thump(70, 30, 0.4, 0.12), 0.32, 0.9],
      ),
      0.25,
      { tail: 0.7 },
    ),
  "spawn-prehistory": () =>
    withReverb(
      layer(
        [handDrum(90, 1051), 0, 1],
        [handDrum(120, 1052), 0.14, 0.8],
        [handDrum(90, 1053), 0.28, 1],
      ),
      0.25,
      { tail: 0.6 },
    ),
  // ── Médiéval
  "hit-melee-knight": () =>
    withReverb(
      layer(
        [click(0.012, 1101, 3500), 0, 0.8],
        [metalRing(420, 1102, 0.25), 0, 0.5],
        [thump(110, 45, 0.25, 0.08), 0, 0.9],
        [debris(0.25, 1103, 9, true), 0.02, 0.6],
      ),
      0.2,
      { tail: 0.6 },
    ),
  "death-knight": () =>
    withReverb(
      layer(
        [voice(700, 380, 0.7, [900, 2200], 1111), 0, 0.45],
        [debris(0.5, 1112, 18, true), 0.25, 1],
        [thump(80, 32, 0.45, 0.14), 0.25, 1],
        [metalRing(300, 1113, 0.3), 0.27, 0.4],
      ),
      0.25,
      { tail: 0.8 },
    ),
  "spawn-medieval": () => {
    const horn = brass(196, 0.35, 1121);
    lowpass(horn, 1800);
    return withReverb(layer([horn, 0, 0.6], [snare(1122), 0, 0.3]), 0.4, { tail: 1 });
  },
  // ── Renaissance
  "shot-musketeer": () =>
    layer(
      [click(0.01, 1201, 2500), 0, 0.6],
      [metalRing(2600, 1202, 0.02), 0, 0.2],
      [powder(1203, 1.1), 0.05, 1],
    ),
  "shot-cannon": () => cannonBoom(1211, 1.8),
  "death-cannon": () =>
    withReverb(
      layer(
        [debris(0.6, 1221, 24), 0, 1],
        [thump(90, 35, 0.4, 0.12), 0, 1],
        [woodKnock(180, 1222, 0.08), 0, 0.6],
        [metalRing(340, 1223, 0.25), 0.05, 0.35],
      ),
      0.3,
      { tail: 0.8 },
    ),
  "spawn-renaissance": () =>
    withReverb(
      layer(
        ...[0, 0.06, 0.12, 0.18, 0.24, 0.3].map(
          (t, i) => [snare(1231 + i), t, 0.5 + i * 0.08] as [Buf, number, number],
        ),
        [timpani(98, 0.5), 0.36, 0.9],
      ),
      0.3,
      { tail: 0.7 },
    ),
  // ── Moderne
  "hit-melee-commando": () =>
    layer(
      [whoosh(0.12, 1301, 2000, 6500, 3), 0, 0.6],
      [thump(140, 60, 0.12, 0.03), 0.08, 0.9],
      [click(0.012, 1302, 1500), 0.08, 0.5],
    ),
  "shot-rifleman": () => burst(3, 0.085, 1311, rifleCrack),
  "shot-tank": () =>
    withReverb(
      layer(
        [cannonBoom(1321, 1.6), 0, 1],
        [metalRing(150, 1322, 0.35), 0, 0.35],
        [debris(0.3, 1323, 8, true), 0.03, 0.4],
      ),
      0.25,
      { tail: 1 },
    ),
  "death-tank": () => layer([explosion(1331, 1.1), 0, 1], [debris(0.8, 1332, 20, true), 0.05, 0.6]),
  "spawn-modern": () =>
    layer(
      [click(0.01, 1341, 2500), 0, 0.7],
      [metalRing(1800, 1342, 0.03), 0, 0.3],
      [click(0.01, 1343, 2000), 0.12, 0.8],
      [metalRing(1400, 1344, 0.04), 0.12, 0.35],
      [thump(120, 60, 0.1, 0.03), 0.12, 0.4],
    ),
  // ── Futur
  "shot-mech": () => energyShot(700, 90, 0.4, 70, 1401),
  "hit-melee-titan": () =>
    withReverb(
      layer(
        [thump(70, 22, 0.8, 0.25), 0, 1],
        [explosion(1411, 0.5, false), 0, 0.6],
        [energyShot(2400, 120, 0.3, 50, 1412), 0, 0.6],
      ),
      0.35,
      { tail: 1.2 },
    ),
  "death-mech": () =>
    layer([explosion(1421, 1), 0, 1], [energyShot(1800, 60, 0.5, 40, 1422), 0, 0.6]),
  "death-titan": () =>
    layer([explosion(1431, 1.4), 0, 1], [energyShot(1500, 40, 0.8, 35, 1432), 0, 0.7]),
  "spawn-future": () => shimmer(1441),
  // ── Tourelles
  "turret-shot-slingTower": () =>
    layer([click(0.012, 1501, 2000), 0, 0.5], [whoosh(0.35, 1502, 400, 1800, 3), 0.01, 1]),
  "turret-shot-boneBallista": () =>
    withReverb(
      layer(
        [twang(55, 1511, 0.5), 0, 0.9],
        [woodKnock(320, 1512, 0.04), 0, 0.6],
        [whoosh(0.3, 1513, 1500, 4500, 3), 0.03, 0.5],
      ),
      0.2,
      { tail: 0.5 },
    ),
  "turret-shot-crossbowTower": () =>
    layer(
      [twang(110, 1521, 0.3), 0, 0.8],
      [click(0.008, 1522, 3500), 0, 0.6],
      [whoosh(0.2, 1523, 3000, 6500, 4), 0.02, 0.45],
    ),
  "turret-shot-trebuchet": () =>
    withReverb(
      layer(
        [creak(0.5, 1531), 0, 0.8],
        [thump(90, 40, 0.35, 0.1), 0.45, 1],
        [whoosh(0.6, 1532, 250, 1100, 2), 0.45, 0.8],
      ),
      0.25,
      { tail: 0.7 },
    ),
  "turret-shot-mortar": () =>
    layer(
      [thump(120, 60, 0.3, 0.06), 0, 1],
      [metalRing(240, 1541, 0.15), 0, 0.4],
      [powder(1542, 0.8), 0, 0.7],
    ),
  "turret-shot-bombard": () => cannonBoom(1551, 2.4),
  "turret-shot-machineGun": () => burst(5, 0.06, 1561, rifleCrack),
  "turret-shot-rocketLauncher": () => {
    const hiss = noise(0.7, 1571);
    bandpass(hiss, expRamp(1500, 4500, 0.5), 1.2);
    applyEnv(hiss, ahrEnv(0.01, 0.35, 0.15));
    return withReverb(
      layer([click(0.01, 1572, 1500), 0, 0.6], [thump(100, 50, 0.2, 0.05), 0, 0.7], [hiss, 0, 0.8]),
      0.3,
      {
        tail: 0.6,
      },
    );
  },
  "turret-shot-howitzer": () => cannonBoom(1581, 2.8),
  "turret-shot-laserTurret": () => energyShot(2600, 1200, 0.12, 120, 1591),
  "turret-shot-ionCannon": () =>
    layer([shimmer(1601), 0, 0.5], [energyShot(900, 120, 0.45, 60, 1602), 0.25, 1]),
  "turret-shot-plasmaTower": () =>
    layer([energyShot(500, 50, 0.7, 45, 1611), 0, 1], [explosion(1612, 0.4, false), 0.05, 0.4]),
};
for (const [key, make] of Object.entries(UNIT_SOUNDS)) {
  add(key, make, key.startsWith("spawn") ? -6 : key.startsWith("death") ? -4 : -2);
}
