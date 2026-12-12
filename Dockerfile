# Local images for `docker compose up`. One install stage, one target per app.
FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci
COPY . .

# The API (Questions) and the worker (Chunks) both embed text. Download the model at build
# time, so a fresh container never waits on the Hub.
FROM deps AS embedding-model
WORKDIR /app/apps/api
RUN node --import tsx --input-type=module \
  --eval "await (await import('./src/modules/processing/embedder.ts')).loadEmbedder()"

FROM embedding-model AS api
EXPOSE 4000
CMD ["node", "--import", "tsx", "src/server.ts"]

FROM embedding-model AS worker
CMD ["node", "--import", "tsx", "src/worker.ts"]

FROM deps AS web
WORKDIR /app/apps/web
RUN npm run build
EXPOSE 3000
CMD ["/app/node_modules/.bin/next", "start"]
