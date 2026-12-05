import { createServer } from "./app";
import { config } from "./config";

const server = createServer();
await server.listen(config.port);
console.info(`Age of War Versus — serveur prêt sur le port ${config.port}`);
