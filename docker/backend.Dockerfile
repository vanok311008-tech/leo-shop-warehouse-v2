FROM node:22-alpine AS base
COPY --from=oven/bun:1-alpine /usr/local/bin/bun /usr/local/bin/bun
RUN apk add --no-cache openssl su-exec

FROM base AS deps
WORKDIR /build
COPY backend/package.json backend/bun.lock ./
RUN bun install --frozen-lockfile --production
COPY backend/prisma.config.mjs ./
COPY backend/prisma ./prisma
RUN bun run prisma generate

FROM base AS backend
ENV NODE_ENV=production \
    PORT=4000 \
    PATH=$PATH:/app/backend/node_modules/.bin
WORKDIR /app/backend

COPY --from=deps /build/node_modules ./node_modules
COPY backend/package.json backend/server.js backend/import-products.js backend/prisma.config.mjs ./
COPY backend/prisma ./prisma
COPY backend/src ./src
COPY products/products.csv /app/products/products.csv

RUN mkdir -p uploads backups && chown node:node uploads backups

# Volumes are mounted as root: hand STORAGE_DIR over to node, then drop privileges
ENTRYPOINT ["sh", "-c", "if [ -n \"$STORAGE_DIR\" ]; then mkdir -p \"$STORAGE_DIR/uploads\" \"$STORAGE_DIR/backups\" && chown -R node:node \"$STORAGE_DIR\" || exit 1; fi; exec su-exec node \"$@\"", "--"]
EXPOSE 4000
CMD ["node", "server.js"]
