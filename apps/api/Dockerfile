# Build from the repository root:
#   docker build -f apps/api/Dockerfile -t openclaw-api .
#
# Run (Mongo on the host; Docker Desktop / macOS / Windows):
#   docker run --rm -p 9432:9432 \
#     -e MONGODB_URI=mongodb://host.docker.internal:27017 \
#     openclaw-api
#
# Linux engine: add --add-host=host.docker.internal:host-gateway

FROM node:22-bookworm-slim

SHELL ["/bin/bash", "-o", "pipefail", "-c"]

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates tini \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY cgs.config.json tsconfig.json ./
RUN node -e "const fs=require('fs');const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));const pm=pkg.packageManager||'';const m=pm.match(/pnpm@([^+]+)/);const v=m?m[1]:'10.33.0';console.log('pnpm@'+v);" \
  | xargs -I{} bash -lc "corepack prepare {} --activate"
COPY apps ./apps

ARG PNPM_FROZEN_LOCKFILE=true
RUN if [ "$PNPM_FROZEN_LOCKFILE" = "true" ]; then \
    pnpm install --filter ./apps/api --frozen-lockfile; \
  else \
    pnpm install --filter ./apps/api --no-frozen-lockfile; \
  fi

ARG APP_ENV=production
ENV NODE_ENV=production
ENV APP_ENV=${APP_ENV}
RUN if [ -z "$APP_ENV" ]; then echo "APP_ENV is not set"; exit 1; fi

EXPOSE 9432

ENV PORT=9432

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["/bin/bash", "-lc", "exec pnpm exec tsx ./apps/api/index.js"]
