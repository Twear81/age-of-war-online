import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

// En dev, le client (Vite, port 5173) parle au serveur Colyseus sur le port 2567.
// En prod, le serveur sert ce build et le WebSocket sur le même port.
export default defineConfig({
  plugins: [preact()],
  server: { port: 5173 },
  build: { outDir: "dist", emptyOutDir: true, chunkSizeWarningLimit: 2000 },
});
