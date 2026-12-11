# Local images for `docker compose up`. One install stage, one target per app.
FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci
COPY . .

FROM deps AS api
WORKDIR /app/apps/api
EXPOSE 4000
CMD ["node", "--import", "tsx", "src/server.ts"]

FROM deps AS web
WORKDIR /app/apps/web
RUN npm run build
EXPOSE 3000
CMD ["/app/node_modules/.bin/next", "start"]
