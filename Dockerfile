# Image du serveur Tempo : API (Node.js + SQLite) et dashboard React compilé.
# Construction : docker compose build ; lancement : docker compose up -d

# 1. Compilation du dashboard
FROM node:22-alpine AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# 2. Serveur
FROM node:22-alpine
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY --from=web /app/web/dist /app/web/dist
ENV TEMPO_PORT=3000 TEMPO_BASE=/donnees/tempo.db TEMPO_WEB=/app/web/dist NODE_ENV=production
VOLUME /donnees
EXPOSE 3000
CMD ["node", "src/index.js"]
