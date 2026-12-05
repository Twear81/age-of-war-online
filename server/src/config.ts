/** Configuration du serveur, lue depuis l'environnement (voir .env.example et docs/deployment.md). */
export const config = {
  port: Number(process.env.PORT ?? 2567),
  /** Dossier du build client à servir en statique ("" pour désactiver). */
  clientDist: process.env.CLIENT_DIST ?? "../client/dist",
  /** Durée pendant laquelle un joueur déconnecté peut revenir avant forfait. */
  reconnectSeconds: Number(process.env.RECONNECT_SECONDS ?? 30),
};
