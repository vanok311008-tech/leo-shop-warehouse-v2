FROM oven/bun:1-alpine AS build
WORKDIR /build
COPY frontend/package.json frontend/bun.lock ./
RUN bun install --frozen-lockfile
COPY frontend/ ./
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN bun run build

FROM oven/bun:1-alpine AS frontend
WORKDIR /app
ENV PORT=8080
COPY --from=build /build/dist ./dist
COPY frontend/serve.js ./
USER bun
EXPOSE 8080
CMD ["bun", "serve.js"]
