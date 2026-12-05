import { GAME_NAME } from "@aow/shared";
import type { Room } from "@colyseus/sdk";
import Phaser from "phaser";
import { createRoom, joinRoom, resumeRoom } from "../net/connection";
import { GAME_WIDTH } from "../render/layout";
import { ageColor, PLAYER_COLORS } from "../render/palette";
import { Button } from "../ui/Button";
import { FONT, TEXT } from "../ui/theme";

const NAME_KEY = "aow:name";

const INPUT_CSS = [
  "width: 300px",
  "padding: 10px 14px",
  "font: 600 20px system-ui, sans-serif",
  "color: #e8ecf4",
  "background: #0d1018",
  "border: 2px solid #2c3548",
  "border-radius: 8px",
  "outline: none",
  "text-align: center",
].join(";");

function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // stockage indisponible : sans importance
  }
}

/** Menu : pseudo, « Créer une partie », « Rejoindre » avec un code. */
export class MenuScene extends Phaser.Scene {
  private status!: Phaser.GameObjects.Text;
  private nameInput!: HTMLInputElement;
  private codeInput!: HTMLInputElement;
  private busy = false;

  constructor() {
    super("menu");
  }

  create(data: { message?: string }): void {
    this.busy = false;
    const cx = GAME_WIDTH / 2;

    // Décor : deux silhouettes de bases aux couleurs des joueurs.
    this.add.rectangle(cx, 640, GAME_WIDTH, 160, 0x3b3326);
    this.add.rectangle(140, 520, 80, 120, PLAYER_COLORS[0], 0.8);
    this.add.triangle(140, 446, 0, 30, 50, 0, 100, 30, ageColor(0));
    this.add.rectangle(GAME_WIDTH - 140, 520, 80, 120, PLAYER_COLORS[1], 0.8);
    this.add.triangle(GAME_WIDTH - 140, 446, 0, 30, 50, 0, 100, 30, ageColor(1));

    this.add
      .text(cx, 90, GAME_NAME, {
        fontFamily: FONT,
        fontSize: "56px",
        fontStyle: "bold",
        color: TEXT.normal,
      })
      .setOrigin(0.5);
    this.add
      .text(cx, 145, "Stratégie 1v1 en ligne · détruisez la base adverse", {
        fontFamily: FONT,
        fontSize: "20px",
        color: TEXT.dim,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 205, "Votre pseudo", { fontFamily: FONT, fontSize: "16px", color: TEXT.dim })
      .setOrigin(0.5);
    this.nameInput = this.add.dom(cx, 245, "input", INPUT_CSS).node as HTMLInputElement;
    this.nameInput.maxLength = 16;
    this.nameInput.placeholder = "Anonyme";
    this.nameInput.value = loadName();

    new Button(this, cx, 320, 340, 60, {
      label: "Créer une partie",
      accent: 0x5ad16b,
      fontSize: 22,
      onClick: () => void this.create_(),
    });

    this.add
      .text(cx, 385, "— ou rejoindre avec un code —", {
        fontFamily: FONT,
        fontSize: "16px",
        color: TEXT.dim,
      })
      .setOrigin(0.5);
    this.codeInput = this.add.dom(
      cx - 90,
      435,
      "input",
      `${INPUT_CSS};width:150px;letter-spacing:4px;text-transform:uppercase`,
    ).node as HTMLInputElement;
    this.codeInput.maxLength = 5;
    this.codeInput.placeholder = "CODE";
    this.codeInput.autocapitalize = "characters";
    this.codeInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") void this.join();
    });
    new Button(this, cx + 110, 435, 170, 52, {
      label: "Rejoindre",
      fontSize: 20,
      onClick: () => void this.join(),
    });

    this.status = this.add
      .text(cx, 500, data?.message ?? "", {
        fontFamily: FONT,
        fontSize: "18px",
        color: TEXT.danger,
        align: "center",
      })
      .setOrigin(0.5);

    void this.tryResume();
  }

  private playerName(): string {
    const name = this.nameInput.value.trim();
    saveName(name);
    return name;
  }

  /** Reprend automatiquement une partie interrompue par un rechargement de page. */
  private async tryResume(): Promise<void> {
    this.busy = true;
    const room = await resumeRoom();
    this.busy = false;
    if (room) this.enterGame(room);
  }

  private async create_(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.setStatus("Création du salon…", TEXT.dim);
    try {
      this.enterGame(await createRoom(this.playerName()));
    } catch (err) {
      this.setStatus(`Impossible de créer la partie : ${(err as Error).message}`);
    } finally {
      this.busy = false;
    }
  }

  private async join(): Promise<void> {
    if (this.busy) return;
    const code = this.codeInput.value.trim().toUpperCase();
    if (code.length < 4) {
      this.setStatus("Entrez le code donné par votre adversaire.");
      return;
    }
    this.busy = true;
    this.setStatus("Connexion…", TEXT.dim);
    try {
      this.enterGame(await joinRoom(code, this.playerName()));
    } catch {
      this.setStatus(`Salon « ${code} » introuvable ou complet.`);
    } finally {
      this.busy = false;
    }
  }

  private enterGame(room: Room): void {
    this.scene.start("game", { room });
  }

  private setStatus(message: string, color: string = TEXT.danger): void {
    this.status.setText(message).setColor(color);
  }
}
