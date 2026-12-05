import { useState } from "preact/hooks";
import type { MatchSession } from "../../app/session";

const END_REASON: Record<string, string> = {
  base_destroyed: "Base détruite",
  forfeit: "Abandon / déconnexion",
  draw: "Les deux bases sont tombées en même temps",
};

/** Calques plein écran : attente de l'adversaire, compte à rebours, fin de partie. */
export function Overlays({ session, onQuit }: { session: MatchSession; onQuit: () => void }) {
  void session.version.value;
  const state = session.state;
  const seat = session.mySeat();
  switch (state.phase) {
    case "waiting":
      return <Waiting code={state.code} onQuit={onQuit} />;
    case "countdown": {
      const n = Math.max(1, Math.ceil(state.countdown));
      return (
        <div class="overlay overlay-light" data-testid="countdown">
          <div class="countdown-number" key={n}>
            {n}
          </div>
          <p>
            Vous êtes{" "}
            <strong class={`seat-text-${seat ?? 0}`}>{seat === 1 ? "rouge" : "bleu"}</strong> :
            votre base est à gauche, l'ennemi arrive par la droite.
          </p>
        </div>
      );
    }
    case "ended":
      return <Ended session={session} onQuit={onQuit} />;
    default:
      return null;
  }
}

function Waiting({ code, onQuit }: { code: string; onQuit: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div class="overlay" data-ui data-testid="waiting">
      <div class="overlay-card">
        <p class="overlay-kicker">Code du salon</p>
        <div class="room-code" data-testid="room-code">
          {code}
        </div>
        <p>Donnez ce code à votre adversaire. La partie démarre dès qu'il rejoint.</p>
        <div class="overlay-actions">
          <button
            type="button"
            class="btn btn-primary"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(code)
                .then(() => setCopied(true))
                .catch(() => setCopied(false));
            }}
          >
            {copied ? "Code copié !" : "Copier le code"}
          </button>
          <button type="button" class="btn btn-danger" onClick={onQuit}>
            Quitter
          </button>
        </div>
      </div>
    </div>
  );
}

function Ended({ session, onQuit }: { session: MatchSession; onQuit: () => void }) {
  const state = session.state;
  const seat = session.mySeat();
  const me = session.me();
  const other = session.opponent();
  const draw = state.winner === -1;
  const won = state.winner === seat;
  const opponentHere = Boolean(other?.occupied && other.connected);

  let info = END_REASON[state.endReason] ?? "";
  if (!opponentHere) info += " · L'adversaire a quitté le salon.";
  else if (me?.rematch) info += " · En attente de l'adversaire pour la revanche…";
  else if (other?.rematch) info += " · L'adversaire propose une revanche !";

  return (
    <div class="overlay" data-ui data-testid="ended">
      <div class="overlay-card">
        <h2 class={draw ? "" : won ? "win" : "lose"} data-testid="result">
          {draw ? "Match nul" : won ? "Victoire !" : "Défaite"}
        </h2>
        <p>{info}</p>
        <div class="overlay-actions">
          {opponentHere ? (
            <button
              type="button"
              class="btn btn-success"
              disabled={me?.rematch}
              onClick={() => session.rematch()}
            >
              Revanche
            </button>
          ) : null}
          <button type="button" class="btn" onClick={onQuit}>
            Menu
          </button>
        </div>
      </div>
    </div>
  );
}
