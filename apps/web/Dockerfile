# syntax=docker/dockerfile:1
FROM oven/bun:1.5.0-slim AS source
WORKDIR /app

COPY --parents package.json bun.lock bunfig.toml patches \
    apps/*/package.json packages/*/package.json testing/*/package.json utils/*/package.json ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts
RUN apt-get update && apt-get install -y --no-install-recommends git
COPY --parents tsconfig.json packages apps/web/.gitignore apps/web/src apps/web/public apps/web/vite.config.ts ./

FROM source AS migrations
RUN bun compile packages/db/migration/index.ts --trim --outfile /migrate

FROM source AS build
# Let Git resolve HEAD without copying history or credentials.
RUN git init -q
COPY --parents .git/HEAD* .git/refs/heads/* .git/packed-refs* ./
ARG VITE_COMMIT_SHA
ARG VITE_SENTRY_DSN
RUN bun run web:build
RUN bun compile apps/web/.output/server/index.mjs --asset apps/web/.output/public --outfile /web

FROM cgr.dev/chainguard/wolfi-base:latest
RUN apk add --no-cache curl
USER nonroot
WORKDIR /home/nonroot
COPY --from=migrations /migrate /migrate
COPY --from=build /web /web
ENV NODE_ENV=production
EXPOSE 3000
ENTRYPOINT ["sh", "-c", "/migrate && exec /web"]
