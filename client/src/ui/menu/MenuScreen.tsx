import { AGES, GAME_NAME } from "@aow/shared";
import type { Room } from "@colyseus/sdk";
import { useEffect, useState } from "preact/hooks";
import { MatchSession } from "../../app/session";
import { actionMenu, screen } from "../../app/store";
import { createRoom, joinRoom, resumeRoom } from "../../net/connection";
import { Stage } from "../Stage";

const NAME_KEY = "aow:name";
const CODE_PATTERN = /^[A-Z2-9]{4,6}$/;

function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function enterMatch(room: Room): void {
  actionMenu.value = "root";
  screen.value = { name: "match", session: new MatchSession(room) };
}

/** Menu : pseudo, « Créer une partie », « Rejoindre » avec un code. */
export function MenuScreen({ message }: { message?: string }) {
  const [name, setName] = useState(savedName);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState(message ?? "");
  const [busy, setBusy] = useState(false);

  // Reprise automatique après un rechargement de page en pleine partie.
  useEffect(() => {
    let cancelled = false;
    void resumeRoom().then((room) => {
      if (room && !cancelled) enterMatch(room);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const playerName = () => {
    const value = name.trim();
    try {
      localStorage.setItem(NAME_KEY, value);
    } catch {
      // ignoré
    }
    return value;
  };

  const run = async (action: () => Promise<Room>, failure: string) => {
    setBusy(true);
    setStatus("Connexion…");
    try {
      enterMatch(await action());
    } catch (err) {
      setStatus(`${failure} : ${(err as Error).message}`);
      setBusy(false);
    }
  };

  const create = () => run(() => createRoom(playerName()), "Impossible de créer la partie");
  const join = () => {
    const normalized = code.trim().toUpperCase();
    if (!CODE_PATTERN.test(normalized)) {
      setStatus("Code invalide : 4 à 6 caractères (lettres et chiffres).");
      return;
    }
    void run(() => joinRoom(normalized, playerName()), "Impossible de rejoindre");
  };

  return (
    <Stage>
      <div class="menu">
        <div class="menu-ages" aria-hidden="true">
          {AGES.map((age) => (
            <span key={age.id} style={{ "--hue": age.hue }}>
              {age.name}
            </span>
          ))}
        </div>
        <h1 class="menu-title">{GAME_NAME}</h1>
        <p class="menu-subtitle">Duel en ligne · 5 âges · une seule ligne de front</p>

        <div class="menu-card">
          <label class="field">
            <span>Pseudo</span>
            <input
              value={name}
              maxLength={16}
              placeholder="Votre pseudo"
              onInput={(e) => setName(e.currentTarget.value)}
            />
          </label>
          <button type="button" class="btn btn-primary btn-big" disabled={busy} onClick={create}>
            Créer une partie
          </button>
          <div class="menu-sep">ou rejoindre avec un code</div>
          <form
            class="join-row"
            onSubmit={(e) => {
              e.preventDefault();
              join();
            }}
          >
            <input
              class="code-input"
              value={code}
              maxLength={6}
              placeholder="CODE"
              aria-label="Code du salon"
              onInput={(e) => setCode(e.currentTarget.value.toUpperCase())}
            />
            <button type="submit" class="btn btn-big" disabled={busy}>
              Rejoindre
            </button>
          </form>
          <p class="menu-status" role="status">
            {status}
          </p>
        </div>

        <ul class="menu-help">
          <li>
            <kbd>1</kbd>–<kbd>4</kbd> unités · <kbd>T</kbd> tourelles · <kbd>V</kbd> vendre ·{" "}
            <kbd>P</kbd> emplacement · <kbd>E</kbd> évoluer · <kbd>Espace</kbd> attaque spéciale
          </li>
          <li>
            Caméra : souris au bord de l'écran, <kbd>←</kbd> <kbd>→</kbd> ou clic sur la mini-carte
          </li>
        </ul>
      </div>
    </Stage>
  );
}
