import { AGES, BALANCE, getAgeDef, getTurretDef, getUnitDef, MAX_AGE } from "@aow/shared";
import Phaser from "phaser";
import type { RemotePlayer, RemoteState } from "../net/types";
import { GAME_WIDTH } from "../render/layout";
import { ageColor, hpColor, PLAYER_COLORS_CSS } from "../render/palette";
import { Button } from "./Button";
import { FONT, TEXT, UI_COLORS } from "./theme";

export interface HudActions {
  spawn(slot: 0 | 1 | 2): void;
  turret(): void;
  evolve(): void;
}

const ROLE_LABEL = { melee: "Mêlée", ranged: "Distance", heavy: "Lourde", elite: "Élite" } as const;
const PANEL_Y = 480;
const TOP_H = 56;
const BAR_W = 300;
const QUEUE_SLOTS = BALANCE.maxQueueSize;

function fmtSeconds(s: number): string {
  return `${s.toFixed(1).replace(".", ",")} s`;
}

function fmtClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Barre de PV d'une base dans le bandeau supérieur. */
class TopHpBar {
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly name: Phaser.GameObjects.Text;
  private readonly value: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    x: number,
    private readonly player: 0 | 1,
  ) {
    const leftAligned = player === 0;
    scene.add.rectangle(x, 38, BAR_W + 4, 14, 0x000000, 0.6).setOrigin(leftAligned ? 0 : 1, 0.5);
    this.fill = scene.add
      .rectangle(leftAligned ? x + 2 : x - 2, 38, BAR_W, 10, hpColor(1))
      .setOrigin(leftAligned ? 0 : 1, 0.5);
    this.name = scene.add
      .text(x, 14, "", {
        fontFamily: FONT,
        fontSize: "16px",
        fontStyle: "bold",
        color: PLAYER_COLORS_CSS[player],
      })
      .setOrigin(leftAligned ? 0 : 1, 0.5);
    this.value = scene.add
      .text(leftAligned ? x + BAR_W + 12 : x - BAR_W - 12, 38, "", {
        fontFamily: FONT,
        fontSize: "14px",
        color: TEXT.normal,
      })
      .setOrigin(leftAligned ? 0 : 1, 0.5);
  }

  update(p: RemotePlayer | undefined, isMe: boolean): void {
    if (!p) return;
    const max = getAgeDef(p.age).baseMaxHp;
    const ratio = Phaser.Math.Clamp(p.baseHp / max, 0, 1);
    this.fill.width = BAR_W * ratio;
    this.fill.fillColor = hpColor(ratio);
    const who = p.occupied ? p.name || `Joueur ${this.player + 1}` : "En attente…";
    const status = p.occupied && !p.connected ? " (déconnecté)" : "";
    this.name.setText(`${who}${isMe ? " (vous)" : ""}${status} · ${getAgeDef(p.age).name}`);
    this.value.setText(`${Math.ceil(Math.max(0, p.baseHp))} PV`);
  }
}

/** HUD complet : bandeau supérieur (PV des deux bases) et panneau inférieur (économie et actions). */
export class Hud {
  private readonly hpBars: [TopHpBar, TopHpBar];
  private readonly centerInfo: Phaser.GameObjects.Text;
  private readonly ageText: Phaser.GameObjects.Text;
  private readonly goldText: Phaser.GameObjects.Text;
  private readonly xpText: Phaser.GameObjects.Text;
  private readonly xpFill: Phaser.GameObjects.Rectangle;
  private readonly unitButtons: Button[] = [];
  private readonly turretButton: Button;
  private readonly evolveButton: Button;
  private readonly queueSlots: {
    bg: Phaser.GameObjects.Rectangle;
    label: Phaser.GameObjects.Text;
    progress: Phaser.GameObjects.Rectangle;
  }[] = [];
  private readonly queueTitle: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    private readonly actions: HudActions,
  ) {
    // ── Bandeau supérieur ─────────────────────────────────────────
    scene.add.rectangle(0, 0, GAME_WIDTH, TOP_H, UI_COLORS.panel).setOrigin(0, 0);
    this.hpBars = [new TopHpBar(scene, 16, 0), new TopHpBar(scene, GAME_WIDTH - 16, 1)];
    this.centerInfo = scene.add
      .text(GAME_WIDTH / 2, TOP_H / 2, "", {
        fontFamily: FONT,
        fontSize: "16px",
        color: TEXT.dim,
        align: "center",
      })
      .setOrigin(0.5);

    // ── Panneau inférieur ─────────────────────────────────────────
    scene.add
      .rectangle(0, PANEL_Y, GAME_WIDTH, 720 - PANEL_Y, UI_COLORS.panel)
      .setOrigin(0, 0)
      .setStrokeStyle(2, UI_COLORS.panelBorder);

    this.ageText = scene.add.text(24, PANEL_Y + 18, "", {
      fontFamily: FONT,
      fontSize: "22px",
      fontStyle: "bold",
      color: "#ffffff",
    });
    this.goldText = scene.add.text(24, PANEL_Y + 56, "", {
      fontFamily: FONT,
      fontSize: "26px",
      fontStyle: "bold",
      color: TEXT.gold,
    });
    this.xpText = scene.add.text(24, PANEL_Y + 100, "", {
      fontFamily: FONT,
      fontSize: "15px",
      color: TEXT.xp,
    });
    scene.add.rectangle(24, PANEL_Y + 130, 264, 14, 0x000000, 0.6).setOrigin(0, 0.5);
    this.xpFill = scene.add.rectangle(26, PANEL_Y + 130, 0, 10, UI_COLORS.xp).setOrigin(0, 0.5);
    scene.add.text(24, PANEL_Y + 150, "Or passif selon l'âge · kills = or + XP", {
      fontFamily: FONT,
      fontSize: "13px",
      color: TEXT.dim,
    });

    // Boutons d'unités (1, 2, 3)
    for (let slot = 0; slot < 3; slot++) {
      const button = new Button(scene, 400 + slot * 170, PANEL_Y + 62, 158, 92, {
        label: "",
        sub: "",
        hint: String(slot + 1),
        onClick: () => this.actions.spawn(slot as 0 | 1 | 2),
      });
      this.unitButtons.push(button);
    }
    this.turretButton = new Button(scene, 920, PANEL_Y + 62, 150, 92, {
      label: "Tourelle",
      sub: "",
      hint: "T",
      accent: 0x46c2a8,
      onClick: () => this.actions.turret(),
    });
    this.evolveButton = new Button(scene, 1090, PANEL_Y + 62, 160, 92, {
      label: "Évoluer",
      sub: "",
      hint: "E",
      accent: UI_COLORS.xp,
      onClick: () => this.actions.evolve(),
    });

    // File de production
    this.queueTitle = scene.add.text(322, PANEL_Y + 140, "", {
      fontFamily: FONT,
      fontSize: "14px",
      color: TEXT.dim,
    });
    for (let i = 0; i < QUEUE_SLOTS; i++) {
      const x = 322 + i * 112;
      const y = PANEL_Y + 186;
      const bg = scene.add.rectangle(x, y, 104, 44, 0x0d1018).setOrigin(0, 0.5);
      bg.setStrokeStyle(1, UI_COLORS.panelBorder);
      const progress = scene.add.rectangle(x + 2, y + 18, 0, 5, 0x5ad16b).setOrigin(0, 0.5);
      const label = scene.add
        .text(x + 52, y - 3, "", { fontFamily: FONT, fontSize: "13px", color: TEXT.normal })
        .setOrigin(0.5);
      this.queueSlots.push({ bg, label, progress });
    }
  }

  update(state: RemoteState, seat: 0 | 1 | null): void {
    const players = [state.players[0], state.players[1]];
    this.hpBars[0].update(players[0], seat === 0);
    this.hpBars[1].update(players[1], seat === 1);
    this.centerInfo.setText(`Salon ${state.code}\n${fmtClock(state.time)}`);

    const me = seat === null ? undefined : players[seat];
    if (!me) return;
    const age = getAgeDef(me.age);

    this.ageText
      .setText(`Âge : ${age.name}`)
      .setColor(Phaser.Display.Color.IntegerToColor(ageColor(me.age, 0.7)).rgba);
    this.goldText.setText(`${me.gold} or`);

    const threshold = age.xpToNextAge;
    if (threshold === null) {
      this.xpText.setText(`XP ${me.xp} · âge maximal atteint`);
      this.xpFill.width = 260;
    } else {
      this.xpText.setText(`XP ${me.xp} / ${threshold} pour ${AGES[me.age + 1]?.name ?? ""}`);
      this.xpFill.width = 260 * Phaser.Math.Clamp(me.xp / threshold, 0, 1);
    }

    age.units.forEach((unitId, slot) => {
      const def = getUnitDef(unitId);
      const button = this.unitButtons[slot];
      if (!def || !button) return;
      button.setLabel(def.name);
      button.setSub(`${ROLE_LABEL[def.role]} · ${def.cost} or\n${fmtSeconds(def.buildTime)}`);
      button.setEnabled(me.gold >= def.cost && me.queue.length < QUEUE_SLOTS);
    });

    const firstTurret = me.turrets[0]?.turretId ?? "";
    if (firstTurret) {
      const owned = getTurretDef(firstTurret);
      const refund = Math.floor((owned?.cost ?? 0) * BALANCE.turretSellRatio);
      this.turretButton.setLabel(owned?.name ?? "Tourelle").setSub(`Vendre +${refund} or`);
      this.turretButton.setEnabled(true);
    } else {
      const def = getTurretDef(age.turrets[0]);
      this.turretButton.setLabel(def?.name ?? "Tourelle").setSub(`Acheter ${def?.cost ?? 0} or`);
      this.turretButton.setEnabled(me.gold >= (def?.cost ?? 0));
    }

    if (me.age >= MAX_AGE || threshold === null) {
      this.evolveButton.setSub("Âge maximal").setEnabled(false).setHighlight(false);
    } else {
      const ready = me.xp >= threshold;
      this.evolveButton
        .setSub(ready ? `→ ${AGES[me.age + 1]?.name ?? ""}` : `${threshold - me.xp} XP restants`)
        .setEnabled(ready)
        .setHighlight(ready);
    }

    this.queueTitle.setText(`Production (${me.queue.length}/${QUEUE_SLOTS})`);
    this.queueSlots.forEach((slot, i) => {
      const item = me.queue[i];
      const def = item ? getUnitDef(item.unitId) : undefined;
      if (!item || !def) {
        slot.label.setText("—").setColor(TEXT.dim);
        slot.progress.width = 0;
        return;
      }
      slot.label.setText(def.name).setColor(TEXT.normal);
      const done = i === 0 ? 1 - item.remaining / def.buildTime : 0;
      slot.progress.width = 100 * Phaser.Math.Clamp(done, 0, 1);
    });
  }
}
