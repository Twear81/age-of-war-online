import {
  BALANCE,
  getAgeDef,
  getTurretDef,
  getUnitDef,
  MAX_AGE,
  MAX_TURRET_SLOTS,
  nextSlotCost,
} from "@aow/shared";
import type { ComponentChildren } from "preact";
import type { MatchSession } from "../../app/session";
import { actionMenu } from "../../app/store";
import { portraitUrl } from "../../assets/manifest";
import type { RemotePlayer } from "../../net/types";
import { fmt, fmtSeconds, ROLE_LABEL } from "../format";
import { Icon, RoleGlyph } from "../icons";
import { perform } from "./actions";
import type { UiAction } from "./shortcuts";

interface ActionButtonProps {
  label: string;
  hotkey: string;
  icon: ComponentChildren;
  detail?: string;
  /** Visuellement atténué (or ou XP insuffisant) mais toujours cliquable : le serveur explique le refus. */
  dim?: boolean;
  highlight?: boolean;
  disabled?: boolean;
  testId?: string;
  onClick: () => void;
}

function ActionButton(props: ActionButtonProps) {
  return (
    <button
      type="button"
      class={`action ${props.dim ? "dim" : ""} ${props.highlight ? "highlight" : ""}`}
      disabled={props.disabled}
      data-testid={props.testId}
      onClick={props.onClick}
    >
      <span class="action-icon">{props.icon}</span>
      <span class="action-label">{props.label}</span>
      {props.detail ? <span class="action-detail">{props.detail}</span> : null}
      <kbd class="action-key">{props.hotkey}</kbd>
    </button>
  );
}

function Portrait({ id, role }: { id: string; role?: string }) {
  const url = portraitUrl(id);
  return url ? <img src={url} alt="" draggable={false} /> : <RoleGlyph role={role ?? "melee"} />;
}

/**
 * Barre d'actions en haut à droite. « Unités », « Tourelles » et « Vendre » ouvrent un sous-menu
 * à la même place (avec « Retour »). Chaque bouton affiche son coût et sa touche.
 */
export function ActionBar({ session, me }: { session: MatchSession; me: RemotePlayer }) {
  // Colyseus mute l'état sur place : lire la version abonne ce composant à chaque patch.
  void session.version.value;
  const menu = actionMenu.value;
  const age = getAgeDef(me.age);
  const run = (action: UiAction) => perform(session, action);
  const back = (
    <ActionButton
      label="Retour"
      hotkey="Échap"
      icon={<Icon.back />}
      testId="action-back"
      onClick={() => run({ type: "menu", menu: "root" })}
    />
  );
  const queueFull = me.queue.length >= BALANCE.maxQueueSize;
  const turrets = Array.from(me.turrets);

  let content: ComponentChildren;
  switch (menu) {
    case "units":
      content = (
        <>
          {age.units.map((unitId, i) => {
            const def = getUnitDef(unitId);
            if (!def) return null;
            return (
              <ActionButton
                key={unitId}
                label={def.name}
                hotkey={String(i + 1)}
                icon={<Portrait id={unitId} role={def.role} />}
                detail={`${fmt(def.cost)} or · ${fmtSeconds(def.buildTime)}`}
                dim={me.gold < def.cost || queueFull}
                testId={`unit-${i + 1}`}
                onClick={() => run({ type: "spawn", index: i })}
              />
            );
          })}
          {back}
        </>
      );
      break;
    case "turrets":
      content = (
        <>
          {age.turrets.map((turretId, i) => {
            const def = getTurretDef(turretId);
            if (!def) return null;
            return (
              <ActionButton
                key={turretId}
                label={def.name}
                hotkey={String(i + 1)}
                icon={<Portrait id={turretId} />}
                detail={`${fmt(def.cost)} or`}
                dim={me.gold < def.cost || !turrets.some((t) => t.turretId === "")}
                testId={`turret-${i + 1}`}
                onClick={() => run({ type: "buyTurret", index: i })}
              />
            );
          })}
          {back}
        </>
      );
      break;
    case "sell":
      content = (
        <>
          {turrets
            .map((slot, index) => ({ slot, index }))
            .map(({ slot, index: i }) => {
              const def = slot.turretId ? getTurretDef(slot.turretId) : undefined;
              const refund = def ? Math.floor(def.cost * BALANCE.turretSellRatio) : 0;
              return (
                <ActionButton
                  key={i}
                  label={def ? def.name : `Emplacement ${i + 1}`}
                  hotkey={String(i + 1)}
                  icon={def ? <Portrait id={def.id} /> : <Icon.slot />}
                  detail={def ? `+${fmt(refund)} or` : "vide"}
                  disabled={!def}
                  testId={`sell-${i + 1}`}
                  onClick={() => run({ type: "sellTurret", slot: i })}
                />
              );
            })}
          {back}
        </>
      );
      break;
    default: {
      const slotCost = nextSlotCost(turrets.length);
      const threshold = age.xpToNextAge;
      const canEvolve = threshold !== null && me.xp >= threshold;
      content = (
        <>
          <ActionButton
            label="Unités"
            hotkey="U"
            icon={<Icon.units />}
            detail="1 · 2 · 3"
            testId="menu-units"
            onClick={() => run({ type: "menu", menu: "units" })}
          />
          <ActionButton
            label="Tourelles"
            hotkey="T"
            icon={<Icon.turret />}
            detail={`${turrets.filter((t) => t.turretId).length}/${turrets.length} posées`}
            testId="menu-turrets"
            onClick={() => run({ type: "menu", menu: "turrets" })}
          />
          <ActionButton
            label="Vendre"
            hotkey="V"
            icon={<Icon.sell />}
            detail="50 %"
            testId="menu-sell"
            onClick={() => run({ type: "menu", menu: "sell" })}
          />
          <ActionButton
            label="Emplacement"
            hotkey="P"
            icon={<Icon.slot />}
            detail={slotCost === null ? `max ${MAX_TURRET_SLOTS}` : `${fmt(slotCost)} or`}
            dim={slotCost === null || me.gold < slotCost}
            testId="buy-slot"
            onClick={() => run({ type: "buySlot" })}
          />
          <ActionButton
            label="Évoluer"
            hotkey="E"
            icon={<Icon.evolve />}
            detail={me.age >= MAX_AGE ? "dernier âge" : `${fmt(threshold ?? 0)} XP`}
            dim={!canEvolve}
            highlight={canEvolve}
            testId="evolve"
            onClick={() => run({ type: "evolve" })}
          />
        </>
      );
    }
  }

  return (
    <div class="action-bar" data-ui data-testid="action-bar" data-menu={menu}>
      {content}
      {menu === "units" ? (
        <div class="action-hint">
          {age.units
            .map((id) => getUnitDef(id))
            .filter((d) => d !== undefined)
            .map(
              (d) =>
                `${d.name} : ${ROLE_LABEL[d.role]} · ${fmt(d.hp)} PV · ${fmt(d.damage)} dégâts`,
            )
            .join("  —  ")}
        </div>
      ) : null}
    </div>
  );
}
