# Development images of the API and the web (docker compose up), and `production`: the API with
# the built web on the same origin, as Railway runs it (change railway-deploy).

# 24.24.0; pinned so every machine runs the same build.
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable && install -d -o node -g node /app
USER node
WORKDIR /app
# Manifests first: changing the code does not install again.
COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --chown=node:node apps/api/package.json apps/api/
COPY --chown=node:node apps/mobile/package.json apps/mobile/
COPY --chown=node:node apps/web/package.json apps/web/
COPY --chown=node:node packages/algorithms/package.json packages/algorithms/
COPY --chown=node:node packages/contracts/package.json packages/contracts/
COPY --chown=node:node packages/protocols/package.json packages/protocols/
COPY --chown=node:node packages/simulator/package.json packages/simulator/
COPY --chown=node:node packages/storage/package.json packages/storage/

FROM base AS api
RUN pnpm install --frozen-lockfile --filter "@fit-tracker/api..."
COPY --chown=node:node packages packages
COPY --chown=node:node apps/api apps/api
WORKDIR /app/apps/api
CMD ["node", "--run", "dev"]

FROM base AS web
RUN pnpm install --frozen-lockfile --filter "@fit-tracker/web..."
COPY --chown=node:node packages/contracts packages/contracts
COPY --chown=node:node apps/web apps/web
WORKDIR /app/apps/web
CMD ["node_modules/.bin/vite", "--host", "0.0.0.0"]

# One stage on purpose: dev dependencies stay in the image but are never loaded, and memory is
# what the bill counts. Migrations run with the same image: node dist/apps/api/src/db/cli.js migrate
FROM base AS production
RUN pnpm install --frozen-lockfile --filter "@fit-tracker/api..." --filter "@fit-tracker/web..."
COPY --chown=node:node packages packages
COPY --chown=node:node apps/api apps/api
COPY --chown=node:node apps/web apps/web
COPY --chown=node:node infra/db/migrations infra/db/migrations
RUN pnpm --filter @fit-tracker/api build && pnpm --filter @fit-tracker/web build
WORKDIR /app/apps/api
ENV NODE_ENV=production HOST=0.0.0.0 WEB_ROOT=/app/apps/web/dist
CMD ["node", "dist/apps/api/src/main.js"]
