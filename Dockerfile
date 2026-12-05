# syntax=docker/dockerfile:1

# ── 1. Build : installe tout le monorepo, construit le client (Vite) et le serveur (esbuild) ──
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --no-audit --no-fund
COPY tsconfig.base.json ./
COPY shared shared
COPY server server
COPY client client
RUN npm run build

# ── 2. Dépendances de production du serveur uniquement ──
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --omit=dev --workspace @aow/server --no-audit --no-fund \
  && npm cache clean --force

# ── 3. Image d'exécution légère, utilisateur non-root ──
FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    PORT=2567 \
    CLIENT_DIST=/app/client/dist \
    RECONNECT_SECONDS=30
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/server/package.json ./server/package.json
COPY --from=build --chown=node:node /app/server/dist ./server/dist
COPY --from=build --chown=node:node /app/client/dist ./client/dist
USER node
EXPOSE 2567
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" >/dev/null || exit 1
CMD ["node", "server/dist/index.js"]
