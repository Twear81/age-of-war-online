import {
  AGES,
  BALANCE,
  direction,
  getAgeDef,
  getSpecialDef,
  getUnitDef,
  MAX_AGE,
  midField,
} from "@aow/shared";
import { useState } from "preact/hooks";
import type { MatchSession } from "../../app/session";
import { openMenu } from "../../app/store";
import { portraitUrl } from "../../assets/manifest";
import type { RemotePlayer, RemoteState } from "../../net/types";
import { fmt } from "../format";
import { Icon, RoleGlyph } from "../icons";
import { ActionBar } from "./ActionBar";
import { AudioControls } from "./AudioControls";
import { perform } from "./actions";
import { Minimap } from "./Minimap";

/**
 * HUD de partie : ressources (haut gauche), production (haut centre), actions puis attaque spéciale
 * (haut droite), mini-carte (bas centre), abandon (bas gauche), audio (bas droite).
 */
export function Hud({ session }: { session: MatchSession }) {
  void session.version.value; // re-rendu à chaque patch d'état
  const state = session.state;
  const me = session.me();
  const foe = session.opponent();
  if (!me || !foe || !state.players) return null;
  const playing = state.phase === "playing";
  const seat = session.mySeat() ?? 0;

  return (
    <div class={`hud ${playing ? "" : "hud-idle"}`}>
      <ResourcePanel me={me} foe={foe} seat={seat} front={holdsEnemyHalf(state, seat)} />
      <ProductionPanel session={session} me={me} onField={unitsOf(state, seat)} />
      <ActionBar session={session} me={me} />
      <SpecialPanel session={session} me={me} />
      <Minimap session={session} />
      <AudioControls />
      <ForfeitButton session={session} />
      <Toasts session={session} />
      <ConnectionBanner session={session} />
    </div>
  );
}

/** Nombre d'unités du joueur sur le terrain (même règle que la simulation). */
function unitsOf(state: RemoteState, seat: 0 | 1): number {
  let count = 0;
  state.units?.forEach((u) => {
    if (u.owner === seat) count++;
  });
  return count;
}

/** Vrai si une unité du joueur a franchi le milieu du terrain (bonus de revenu, cf. simulation). */
function holdsEnemyHalf(state: RemoteState, seat: 0 | 1): boolean {
  let holds = false;
  const mid = midField();
  state.units?.forEach((u) => {
    if (u.owner === seat && (u.x - mid) * direction(seat) > 0) holds = true;
  });
  return holds;
}

function ResourcePanel({
  me,
  foe,
  seat,
  front,
}: {
  me: RemotePlayer;
  foe: RemotePlayer;
  seat: 0 | 1;
  front: boolean;
}) {
  const age = getAgeDef(me.age);
  const next = me.age < MAX_AGE ? AGES[me.age + 1] : undefined;
  const threshold = age.xpToNextAge;
  const xpRatio = threshold ? Math.min(1, me.xp / threshold) : 1;
  const foeAge = getAgeDef(foe.age);
  return (
    <div class="panel resources">
      <div class="gold" data-testid="gold">
        <Icon.coin size={30} />
        <strong>{fmt(me.gold)}</strong>
        <small
          class={front ? "front-bonus" : ""}
          title={
            front
              ? "Bonus de revenu : vos unités tiennent la moitié adverse du terrain"
              : "Revenu passif (+50 % quand vos unités tiennent la moitié adverse)"
          }
        >
          +{fmtRate(age.passiveGoldPerSecond * (front ? 1 + BALANCE.frontIncomeBonus : 1))}/s
        </small>
      </div>
      <div class="xp">
        <div class="xp-head">
          <span class={`age-badge seat-${seat}`}>{age.name}</span>
          <span>
            XP {fmt(me.xp)}
            {threshold ? ` / ${fmt(threshold)}` : ""}
          </span>
        </div>
        <div class="bar">
          <div
            class={`bar-fill ${xpRatio >= 1 && next ? "ready" : ""}`}
            style={{ width: `${xpRatio * 100}%` }}
          />
        </div>
        <small>{next ? `Prochain âge : ${next.name}` : "Dernier âge atteint"}</small>
      </div>
      <div class="bases">
        <BaseLine
          label={me.name ? `Vous (${me.name})` : "Votre base"}
          hp={me.baseHp}
          max={age.baseMaxHp}
        />
        <BaseLine
          label={`${foe.name || "Adversaire"} · ${foeAge.name}`}
          hp={foe.baseHp}
          max={foeAge.baseMaxHp}
          foe
        />
      </div>
    </div>
  );
}

function BaseLine({
  label,
  hp,
  max,
  foe,
}: {
  label: string;
  hp: number;
  max: number;
  foe?: boolean;
}) {
  const ratio = Math.max(0, Math.min(1, hp / max));
  return (
    <div class={`base-line ${foe ? "foe" : ""}`}>
      <span>{label}</span>
      <div class="bar small">
        <div class="bar-fill hp" style={{ width: `${ratio * 100}%` }} />
      </div>
      <span class="num">{fmt(Math.max(0, Math.ceil(hp)))}</span>
    </div>
  );
}

/** Revenu par seconde, une décimale au plus, virgule française. */
function fmtRate(value: number): string {
  return String(Math.round(value * 10) / 10).replace(".", ",");
}

function ProductionPanel({
  session,
  me,
  onField,
}: {
  session: MatchSession;
  me: RemotePlayer;
  onField: number;
}) {
  const full = onField >= BALANCE.maxUnitsOnField;
  const queue = Array.from(me.queue);
  const head = queue[0];
  const headDef = head ? getUnitDef(head.unitId) : undefined;
  const progress = head && headDef ? 1 - head.remaining / headDef.buildTime : 0;
  const slots = Array.from({ length: BALANCE.maxQueueSize }, (_, position) => ({
    position,
    item: queue[position],
  }));
  return (
    <div class="panel production" data-ui data-testid="production">
      <div class="production-label">
        <span>
          {headDef
            ? head && head.remaining <= 0
              ? full
                ? `Terrain plein : ${headDef.name} attend une place…`
                : `${headDef.name} attend la voie libre…`
              : `Production : ${headDef.name}`
            : "Aucune production"}
        </span>
        <small
          class={`unit-count ${full ? "full" : ""}`}
          data-testid="unit-count"
          title={`Au plus ${BALANCE.maxUnitsOnField} unités sur le terrain`}
        >
          {onField}/{BALANCE.maxUnitsOnField}
        </small>
      </div>
      <div class="bar">
        <div class="bar-fill prod" style={{ width: `${Math.max(0, progress) * 100}%` }} />
      </div>
      <div class="queue">
        {slots.map(({ position, item }) => {
          const def = item ? getUnitDef(item.unitId) : undefined;
          if (!def) return <div key={position} class="queue-slot" />;
          const url = portraitUrl(def.id);
          return (
            <button
              key={position}
              type="button"
              class="queue-slot filled"
              data-testid={`queue-${position}`}
              title={`${def.name} — cliquer pour annuler (+${fmt(def.cost)} or)`}
              aria-label={`Annuler ${def.name}`}
              onClick={() => perform(session, { type: "cancelSpawn", position })}
            >
              {url ? (
                <img src={url} alt="" draggable={false} />
              ) : (
                <RoleGlyph role={def.role} size={18} />
              )}
              <span class="queue-cancel" aria-hidden="true">
                ✕
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Attaque spéciale : sous la barre d'actions, jauge qui se remplit et icône du pouvoir de l'âge. */
function SpecialPanel({ session, me }: { session: MatchSession; me: RemotePlayer }) {
  // Colyseus mute l'état sur place : lire la version abonne ce composant à chaque patch.
  void session.version.value;
  const def = getSpecialDef(getAgeDef(me.age).special);
  if (!def) return null;
  const ready = me.specialCooldown <= 0;
  const ratio = ready ? 1 : Math.max(0, Math.min(1, 1 - me.specialCooldown / def.cooldown));
  const url = portraitUrl(def.id);
  return (
    <button
      type="button"
      class={`special ${ready ? "ready" : ""}`}
      data-ui
      data-testid="special"
      onClick={() => perform(session, { type: "special" })}
      aria-label={`Attaque spéciale : ${def.name}`}
    >
      <span class="special-icon">
        {url ? <img src={url} alt="" draggable={false} /> : <Icon.special size={30} />}
      </span>
      <span class="special-body">
        <span class="special-head">
          <strong>{def.name}</strong>
          <small title="Se remplit avec le temps, et bien plus vite quand vos unités frappent">
            {ready ? "Prête !" : `${Math.floor(ratio * 100)} %`}
          </small>
        </span>
        <span class="bar special-bar">
          <span class="bar-fill" style={{ width: `${ratio * 100}%` }} />
        </span>
      </span>
      <kbd>Espace</kbd>
    </button>
  );
}

function ForfeitButton({ session }: { session: MatchSession }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div class="forfeit" data-ui>
      {confirming ? (
        <>
          <button
            type="button"
            class="btn btn-danger btn-small"
            onClick={() => {
              session.leave();
              openMenu();
            }}
          >
            <Icon.flag size={16} /> Confirmer l'abandon
          </button>
          <button type="button" class="btn btn-small" onClick={() => setConfirming(false)}>
            Annuler
          </button>
        </>
      ) : (
        <button type="button" class="btn btn-small" onClick={() => setConfirming(true)}>
          <Icon.flag size={16} /> Abandonner
        </button>
      )}
    </div>
  );
}

function Toasts({ session }: { session: MatchSession }) {
  return (
    <div class="toasts" aria-live="polite">
      {session.toasts.value.map((t) => (
        <div key={t.id} class={`toast tone-${t.tone}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

function ConnectionBanner({ session }: { session: MatchSession }) {
  const state = session.state;
  let text = "";
  if (session.dropped.value) text = "Connexion perdue — reconnexion en cours…";
  else if (state.reconnectTimeout > 0)
    text = `Adversaire déconnecté — partie en pause (forfait dans ${Math.ceil(state.reconnectTimeout)} s)`;
  return text ? (
    <div class="banner" role="alert">
      {text}
    </div>
  ) : null;
}
