/**
 * Description artistique des unités : apparence (Look) + port d'arme pour les humanoïdes,
 * générateur dédié pour les montures et véhicules. Les identifiants sont ceux de shared/src/data.
 */
import { UNITS } from "@aow/shared";
import { type Carry, FRAME_MS, humanoidAnims, type Tag } from "./anim";
import { drawHumanoid, type Look, RIG } from "./humanoid";
import { MOUNTED } from "./mounts";
import { C } from "./palette";
import type { Anim, SheetSpec } from "./sheet";
import { at, Defs, Pen } from "./svg";

interface HumanoidArt {
  look: Look;
  carry: Carry;
  /** Hauteur à l'écran en multiple de la largeur au sol (défaut 1.6). */
  heightRatio?: number;
}

const HUMANOIDS: Record<string, HumanoidArt> = {
  clubman: {
    carry: "melee",
    look: {
      skin: C.skin,
      hair: C.hairDark,
      beard: C.hairBrown,
      head: "shaggy",
      gear: C.hairDark,
      torso: "fur",
      top: C.fur,
      legs: C.furDark,
      boots: C.leather,
      weapon: "club",
      bulk: 1.12,
    },
  },
  slinger: {
    carry: "sling",
    look: {
      skin: C.skin,
      hair: C.hairBrown,
      head: "boneBand",
      gear: C.bone,
      torso: "fur",
      top: C.furLight,
      legs: C.fur,
      boots: C.leather,
      weapon: "sling",
      faceDetail: "paint",
    },
  },
  swordsman: {
    carry: "melee",
    look: {
      skin: C.skin,
      beard: C.hairBrown,
      head: "nasal",
      gear: C.steel,
      torso: "mail",
      top: C.steel,
      topAccent: C.clothRed,
      sleeves: C.steelDark,
      legs: C.leather,
      boots: C.wood,
      belt: C.leather,
      weapon: "sword",
      shield: C.clothRed,
    },
  },
  archer: {
    carry: "bow",
    look: {
      skin: C.skin,
      head: "hood",
      gear: C.clothGreen,
      torso: "tunic",
      top: C.clothGreen,
      topAccent: C.leather,
      legs: C.leather,
      boots: C.wood,
      belt: C.leather,
      weapon: "bow",
    },
  },
  duelist: {
    carry: "thrust",
    look: {
      skin: C.skin,
      hair: C.hairBrown,
      beard: C.hairBrown,
      head: "plumedHat",
      gear: C.hat,
      gearAccent: C.brass,
      torso: "doublet",
      top: C.coatRed,
      topAccent: C.linen,
      legs: C.hat,
      boots: C.black,
      belt: C.leather,
      weapon: "rapier",
    },
  },
  musketeer: {
    carry: "gun",
    look: {
      skin: C.skin,
      beard: C.hairDark,
      head: "morion",
      gear: C.brass,
      torso: "coat",
      top: C.coatBlue,
      topAccent: C.linen,
      legs: C.linen,
      boots: C.black,
      belt: C.leather,
      weapon: "musket",
    },
  },
  commando: {
    carry: "thrust",
    look: {
      skin: C.skin,
      hair: C.hairDark,
      head: "bandana",
      gear: C.black,
      torso: "fatigues",
      top: C.olive,
      topAccent: C.black,
      legs: C.oliveDark,
      boots: C.black,
      belt: C.black,
      weapon: "knife",
      faceDetail: "paint",
    },
  },
  rifleman: {
    carry: "gun",
    look: {
      skin: C.skin,
      head: "combat",
      gear: C.olive,
      torso: "fatigues",
      top: C.khaki,
      topAccent: C.oliveDark,
      legs: C.olive,
      boots: C.black,
      belt: C.black,
      weapon: "rifle",
    },
  },
  cyborg: {
    carry: "melee",
    look: {
      skin: C.armorMid,
      head: "cyberVisor",
      gear: C.armor,
      torso: "suit",
      top: C.armor,
      sleeves: C.armorDark,
      legs: C.armorDark,
      boots: C.armor,
      shoulderPad: C.armor,
      weapon: "energyBlade",
      glow: C.glow,
    },
  },
  plasmaTrooper: {
    carry: "gun",
    look: {
      skin: C.skin,
      head: "dome",
      gear: C.armor,
      torso: "suit",
      top: C.armor,
      sleeves: C.armorMid,
      legs: C.armorDark,
      boots: C.armor,
      shoulderPad: C.armorMid,
      weapon: "plasmaRifle",
      glow: C.glow,
    },
  },
  titan: {
    carry: "hammer",
    heightRatio: 1.35,
    look: {
      skin: C.armorMid,
      head: "titanHelm",
      gear: C.armor,
      gearAccent: C.glowHot,
      torso: "plate",
      top: C.armor,
      topAccent: C.glowHot,
      sleeves: C.armorDark,
      legs: C.armorDark,
      boots: C.armor,
      shoulderPad: C.armor,
      bulk: 1.45,
      weapon: "hammer",
      glow: C.glowHot,
    },
  },
};

const TAGS: Tag[] = ["walk", "idle", "attack", "death"];
/** Cadre d'une image humanoïde, en unités rig (place pour l'arme levée et la chute). */
const RIG_FRAME = { w: 64, h: 56 };

function humanoidSheet(size: number, art: HumanoidArt): SheetSpec {
  const k = (size * (art.heightRatio ?? 1.6)) / RIG.height;
  const defs = new Defs();
  const pen = new Pen(defs, k);
  const anims = humanoidAnims(art.carry);
  return {
    w: Math.ceil(RIG_FRAME.w * k),
    h: Math.ceil(RIG_FRAME.h * k),
    defs,
    anims: TAGS.map(
      (tag): Anim => ({
        tag,
        ms: FRAME_MS[tag],
        frames: anims[tag].map((pose) => at(0, 0, k, drawHumanoid(pen, art.look, pose))),
      }),
    ),
  };
}

/** Planche animée de chaque unité, indexée par id. */
export function unitSheets(only?: (id: string) => boolean): Map<string, SheetSpec> {
  const out = new Map<string, SheetSpec>();
  for (const def of Object.values(UNITS)) {
    if (only && !only(def.id)) continue;
    const human = HUMANOIDS[def.id];
    const mounted = MOUNTED[def.id];
    if (human) out.set(def.id, humanoidSheet(def.size, human));
    else if (mounted) out.set(def.id, mounted(def.size));
    else throw new Error(`Pas de direction artistique pour l'unité ${def.id}`);
  }
  return out;
}
