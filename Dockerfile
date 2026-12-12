FROM node:22-alpine AS base
COPY --from=oven/bun:1-alpine /usr/local/bin/bun /usr/local/bin/bun
RUN apk add --no-cache openssl

FROM base AS frontend-build
WORKDIR /build
COPY frontend/package.json frontend/bun.lock ./
RUN bun install --frozen-lockfile
COPY frontend/ ./
RUN bun run build

FROM base AS backend-deps
WORKDIR /build
COPY backend/package.json backend/bun.lock ./
RUN bun install --frozen-lockfile --production
COPY backend/prisma.config.mjs ./
COPY backend/prisma ./prisma
RUN bun run prisma generate

FROM nginx:1-alpine AS frontend
COPY --from=frontend-build /build/dist /usr/share/nginx/html

FROM node:22-alpine AS backend
RUN apk add --no-cache openssl
ENV NODE_ENV=production \
    PORT=4000 \
    CONFIG_FILE=/app/data/warehouse-config.json \
    PATH=$PATH:/app/backend/node_modules/.bin
WORKDIR /app/backend

COPY --from=backend-deps /build/node_modules ./node_modules
COPY backend/package.json backend/server.js backend/import-products.js backend/prisma.config.mjs ./
COPY backend/prisma ./prisma
COPY backend/src ./src

RUN mkdir -p uploads backups /app/data && chown node:node uploads backups /app/data

USER node
EXPOSE 4000
CMD ["sh", "-c", "prisma migrate deploy || exit 1; prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma; node import-products.js || exit 1; exec node server.js"]
