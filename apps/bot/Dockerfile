# syntax=docker/dockerfile:1
FROM oven/bun:1.5.0-slim AS build
WORKDIR /app

COPY --parents package.json bun.lock bunfig.toml patches \
    apps/*/package.json packages/*/package.json testing/*/package.json utils/*/package.json ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts

COPY --parents tsconfig.json packages apps/web/src apps/web/public/locales apps/bot/src ./
RUN bun compile apps/bot/src/index.ts --outfile /bot

FROM cgr.dev/chainguard/wolfi-base:latest
RUN apk add --no-cache curl
USER nonroot
WORKDIR /home/nonroot
COPY --from=build /bot /bot
ENV NODE_ENV=production IS_BOT_RUNTIME=true
EXPOSE 3001
ENTRYPOINT ["/bot"]
