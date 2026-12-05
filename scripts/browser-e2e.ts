/**
 * Test de rendu dans un vrai navigateur (Playwright + Chromium headless).
 *
 *   npm run build && npm run e2e:browser
 *   E2E_SCALE=2 npm run e2e:browser   # écran haute densité (canevas ×2 ; lent sans GPU : captures surtout)
 *
 * Lance le serveur de production (qui sert le client buildé), ouvre deux onglets isolés :
 * l'hôte crée un salon, l'invité le rejoint par son code. On vérifie ensuite le rendu réel :
 * canevas non vide, HUD, défilement de caméra par les bords, production d'unités (bouton et
 * clavier), achat de tourelle, attaque spéciale, puis abandon de l'invité → écran de victoire.
 * Les captures d'écran sont écrites dans test-results/browser/.
 */
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { AGES, getTurretDef } from "@aow/shared";
import { type Browser, chromium, type Page } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 2571);
const URL = `http://127.0.0.1:${PORT}`;
const root = resolve(import.meta.dirname, "..");
const shots = resolve(root, "test-results/browser");
const VIEWPORT = { width: 1280, height: 720 };
/** Densité de pixels simulée (E2E_SCALE=2 : écran Retina, canevas rendu en ×2). */
const SCALE = Number(process.env.E2E_SCALE ?? 1);

const log = (msg: string) => console.log(`[browser] ${msg}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Échec : ${message}`);
  log(`✓ ${message}`);
}

function startServer(): ChildProcess {
  const entry = resolve(root, "server/dist/index.js");
  const dist = resolve(root, "client/dist/index.html");
  if (!existsSync(entry) || !existsSync(dist)) {
    throw new Error("Build introuvable : lancez `npm run build` avant `npm run e2e:browser`.");
  }
  const child = spawn(process.execPath, [entry], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(PORT),
      CLIENT_DIST: resolve(root, "client/dist"),
      SIM_SPEED: "2",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stderr?.on("data", (d: Buffer) => process.stderr.write(`[server] ${d}`));
  return child;
}

async function waitForServer(): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < 15_000) {
    try {
      if ((await fetch(`${URL}/healthz`)).ok) return;
    } catch {
      // pas encore prêt
    }
    await sleep(100);
  }
  throw new Error("Le serveur ne répond pas sur /healthz");
}

/** Ouvre un onglet isolé et fait échouer le test à la moindre erreur JavaScript. */
async function openPlayer(browser: Browser, name: string, errors: string[]): Promise<Page> {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: SCALE });
  const page = await context.newPage();
  page.on("pageerror", (err) => errors.push(`${name}: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`${name} (console): ${msg.text()}`);
  });
  await page.goto(URL);
  await page.getByPlaceholder("Votre pseudo").fill(name);
  return page;
}

const gold = async (page: Page) =>
  Number(
    ((await page.getByTestId("gold").locator("strong").textContent()) ?? "").replace(/\D/g, ""),
  );
const cameraScroll = async (page: Page) =>
  Number(await page.getByTestId("minimap").getAttribute("data-camera"));

/**
 * Nombre de couleurs distinctes (échantillonnées) dans une capture du canevas.
 * Un canevas noir ou d'une seule teinte en a très peu ; une scène rendue en a des dizaines.
 */
async function canvasColorCount(page: Page): Promise<number> {
  const png = await page.locator(".canvas-layer canvas").screenshot();
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext("2d");
    if (!ctx) return 0;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    const colors = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 97) {
      colors.add(
        ((data[i] ?? 0) >> 3) * 1024 + ((data[i + 1] ?? 0) >> 3) * 32 + ((data[i + 2] ?? 0) >> 3),
      );
    }
    return colors.size;
  }, png.toString("base64"));
}

async function main(): Promise<void> {
  mkdirSync(shots, { recursive: true });
  const server = startServer();
  let browser: Browser | undefined;
  const errors: string[] = [];
  try {
    await waitForServer();
    browser = await chromium.launch();

    // --- Menu et création du salon
    const host = await openPlayer(browser, "Hôte", errors);
    await host.screenshot({ path: resolve(shots, "01-menu.png") });
    assert(
      await host.getByRole("button", { name: "Créer une partie" }).isVisible(),
      "menu affiché",
    );
    await host.getByRole("button", { name: "Créer une partie" }).click();
    const code = ((await host.getByTestId("room-code").textContent()) ?? "").trim();
    assert(/^[A-Z2-9]{4,6}$/.test(code), `salon créé, code ${code}`);
    await host.screenshot({ path: resolve(shots, "02-waiting.png") });

    // --- L'invité rejoint
    const guest = await openPlayer(browser, "Invité", errors);
    // La partie de l'hôte apparaît dans la liste des parties en attente, avec son pseudo.
    const entry = guest.getByTestId(`lobby-${code}`);
    await entry.waitFor({ timeout: 8_000 });
    assert((await entry.textContent())?.includes("Hôte"), "partie de l'hôte listée dans le menu");
    await guest.screenshot({ path: resolve(shots, "02b-lobby.png") });
    await entry.getByRole("button", { name: "Rejoindre" }).click();
    await host.getByTestId("countdown").waitFor({ timeout: 10_000 });
    assert(true, "compte à rebours affiché chez l'hôte");
    await host.screenshot({ path: resolve(shots, "03-countdown.png") });
    await host.getByTestId("countdown").waitFor({ state: "detached", timeout: 10_000 });
    await guest.getByTestId("countdown").waitFor({ state: "detached", timeout: 10_000 });

    // --- Rendu du champ de bataille et du HUD
    for (const [label, page] of [
      ["hôte", host],
      ["invité", guest],
    ] as const) {
      const colors = await canvasColorCount(page);
      assert(colors > 20, `canevas rendu chez l'${label} (${colors} couleurs échantillonnées)`);
      assert(
        await page.getByTestId("action-bar").isVisible(),
        `barre d'actions visible (${label})`,
      );
      assert(await page.getByTestId("production").isVisible(), `panneau de production (${label})`);
      const box = await page.getByTestId("action-bar").boundingBox();
      assert(
        box !== null && box.x + box.width > VIEWPORT.width - 40 && box.y < 40,
        `barre d'actions en haut à droite (${label})`,
      );
    }
    // Vue en miroir : chacun voit sa base à gauche, caméra au départ sur elle.
    for (const [label, page] of [
      ["hôte", host],
      ["invité", guest],
    ] as const) {
      assert((await cameraScroll(page)) < 200, `caméra de l'${label} sur sa base`);
      const mine = await page.locator(".mm-base.mine").boundingBox();
      const map = await page.getByTestId("minimap").boundingBox();
      assert(
        mine !== null && map !== null && mine.x < map.x + map.width / 4,
        `base de l'${label} affichée à gauche (mini-carte)`,
      );
    }

    // --- Défilement par les bords (souris sur le champ de bataille, hors interface)
    const before = await cameraScroll(host);
    await host.mouse.move(VIEWPORT.width - 4, 420);
    await sleep(900);
    const afterRight = await cameraScroll(host);
    assert(
      afterRight > before + 250,
      `souris au bord droit → caméra à droite (${before} → ${afterRight})`,
    );
    await host.mouse.move(VIEWPORT.width / 2, 420);
    await sleep(200);
    const stopped = await cameraScroll(host);
    await sleep(300);
    assert((await cameraScroll(host)) === stopped, "souris au centre → caméra immobile");
    await host.mouse.move(3, 420);
    await sleep(900);
    const afterLeft = await cameraScroll(host);
    assert(
      afterLeft < stopped - 250,
      `souris au bord gauche → caméra à gauche (${stopped} → ${afterLeft})`,
    );
    // Le bord droit est couvert par l'interface en haut : pas de défilement sous les boutons.
    await host.mouse.move(VIEWPORT.width - 30, 50);
    const underUi = await cameraScroll(host);
    await sleep(500);
    assert(
      (await cameraScroll(host)) === underUi,
      "pas de défilement quand la souris est sur l'interface",
    );
    await host.mouse.move(VIEWPORT.width / 2, 420);

    // --- Production : bouton puis raccourci clavier
    const goldStart = await gold(host);
    await host.getByTestId("menu-units").click();
    assert(
      (await host.getByTestId("action-bar").getAttribute("data-menu")) === "units",
      "sous-menu Unités",
    );
    await host.getByTestId("unit-1").click();
    await host.keyboard.press("Digit1");
    await host.locator(".queue-slot.filled").first().waitFor({ timeout: 3_000 });
    assert(
      (await gold(host)) < goldStart,
      `unités achetées (or ${goldStart} → ${await gold(host)})`,
    );
    // Clic sur une unité de la file → annulée et remboursée.
    // File bien remplie : la dernière unité ne peut pas sortir de production pendant le clic.
    for (let i = 0; i < 4; i++) await host.keyboard.press("Digit1");
    const lastQueued = host.locator("button.queue-slot").last();
    await lastQueued.waitFor({ timeout: 3_000 });
    const goldBeforeCancel = await gold(host);
    // `force` : la file se re-rend à chaque patch, attendre qu'elle soit « stable » la viderait.
    await lastQueued.click({ timeout: 5_000, force: true });
    await host.waitForFunction(
      (g) =>
        Number(
          document.querySelector("[data-testid=gold] strong")?.textContent?.replace(/\D/g, ""),
        ) >=
        g + 15,
      goldBeforeCancel,
      { timeout: 3_000 },
    );
    assert(true, "clic sur une unité en file → annulée et remboursée");
    await guest.locator(".mm-unit.owner-0").first().waitFor({ timeout: 15_000 });
    assert(true, "les unités de l'hôte apparaissent sur la mini-carte de l'invité");
    await host.screenshot({ path: resolve(shots, "04-host-base.png") });
    await host.keyboard.press("Escape");
    assert(
      (await host.getByTestId("action-bar").getAttribute("data-menu")) === "root",
      "Échap revient au menu",
    );

    // --- Tourelle au clavier (T puis 1), vérifiée dans le menu Vendre
    await host.keyboard.press("KeyT");
    await host.getByTestId("turret-1").waitFor();
    // Attendre de pouvoir payer la tourelle (l'or dépensé en unités dépend du rythme du navigateur).
    await host.waitForFunction(
      (cost) =>
        Number(
          document.querySelector("[data-testid=gold] strong")?.textContent?.replace(/\D/g, ""),
        ) >= cost,
      getTurretDef(AGES[0]?.turrets[0] ?? "")?.cost ?? 0,
      { timeout: 30_000 },
    );
    const goldTurret = await gold(host);
    await host.keyboard.press("Digit1");
    await host.waitForFunction(
      (g) =>
        Number(
          document.querySelector("[data-testid=gold] strong")?.textContent?.replace(/\D/g, ""),
        ) < g,
      goldTurret,
      { timeout: 3_000 },
    );
    await host.getByTestId("action-back").click();
    await host.getByTestId("menu-sell").click();
    assert(
      await host.getByTestId("sell-1").isEnabled(),
      "tourelle posée (vendable dans l'emplacement 1)",
    );
    await host.keyboard.press("Escape");

    // --- Attaque spéciale : la jauge démarre vide et se remplit en combattant
    const special = host.getByTestId("special");
    assert(
      !(await special.getAttribute("class"))?.includes("ready") &&
        /\d+ %/.test((await special.textContent()) ?? ""),
      "jauge de l'attaque spéciale affichée en pourcentage, vide au départ",
    );
    assert(
      /\d+\/\d+/.test((await host.getByTestId("unit-count").textContent()) ?? ""),
      "compteur d'unités sur le terrain affiché",
    );

    // Laisser les unités avancer, centrer la caméra via la mini-carte puis capturer.
    await sleep(2_500);
    const minimap = await host.getByTestId("minimap").boundingBox();
    if (minimap)
      await host.mouse.click(minimap.x + minimap.width * 0.75, minimap.y + minimap.height / 2);
    await sleep(800);
    assert(
      (await cameraScroll(host)) > 250,
      "clic sur la mini-carte → caméra centrée sur ce point",
    );
    await host.screenshot({ path: resolve(shots, "05-battle-host.png") });
    await guest.screenshot({ path: resolve(shots, "06-battle-guest.png") });

    // --- Abandon de l'invité → victoire de l'hôte
    await guest.getByRole("button", { name: "Abandonner" }).click();
    await guest.getByRole("button", { name: "Confirmer l'abandon" }).click();
    await guest.getByRole("button", { name: "Créer une partie" }).waitFor({ timeout: 5_000 });
    assert(true, "l'invité revient au menu après l'abandon");
    await host.getByTestId("ended").waitFor({ timeout: 10_000 });
    assert(
      ((await host.getByTestId("result").textContent()) ?? "").includes("Victoire"),
      "écran de victoire chez l'hôte",
    );
    await host.screenshot({ path: resolve(shots, "07-victory.png") });
    await host.getByRole("button", { name: "Menu" }).click();
    await host.getByRole("button", { name: "Créer une partie" }).waitFor({ timeout: 5_000 });
    assert(true, "retour au menu");

    assert(
      errors.length === 0,
      `aucune erreur JavaScript${errors.length ? ` :\n${errors.join("\n")}` : ""}`,
    );
    log(`Captures : ${shots}`);
  } finally {
    await browser?.close();
    server.kill();
  }
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    console.error(err);
    process.exit(1);
  },
);
