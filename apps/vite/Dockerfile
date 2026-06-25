# Build from the repository root (development installs deps; other envs run `vite build`):
#   docker build -f apps/vite/Dockerfile -t openclaw-web .
#
# Optional: point the browser at the local proxy API route (see docker-testing.mdx):
#   docker build -f apps/vite/Dockerfile \
#     --build-arg VITE_OPENCLAW_API_ACTION_URL=http://localhost:3333/center.api/action \
#     -t openclaw-web .
#
# Run the production preview server:
#   docker run --rm -p 4173:4173 openclaw-web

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
    pnpm install --frozen-lockfile; \
  else \
    pnpm install --no-frozen-lockfile; \
  fi

ARG APP_ENV=production
ARG OPENCLAW_VITE_APP_ENTRY=center
ARG VITE_OPENCLAW_API_ACTION_URL=http://localhost:3333/center.api/action
ARG VITE_CLERK_PUBLISHABLE_KEY
ARG VITE_CENTER_DEV_WORKSPACE_ID
ENV APP_ENV=${APP_ENV}
ENV OPENCLAW_VITE_APP_ENTRY=${OPENCLAW_VITE_APP_ENTRY}
ENV VITE_OPENCLAW_API_ACTION_URL=${VITE_OPENCLAW_API_ACTION_URL}
ENV VITE_CLERK_PUBLISHABLE_KEY=${VITE_CLERK_PUBLISHABLE_KEY}
ENV VITE_CENTER_DEV_WORKSPACE_ID=${VITE_CENTER_DEV_WORKSPACE_ID}
RUN if [ -z "$APP_ENV" ]; then echo "APP_ENV is not set"; exit 1; fi

RUN if [ "$APP_ENV" = "development" ]; then \
    echo "Skipping vite build for development image; container will run vite dev."; \
  elif [ "$OPENCLAW_VITE_APP_ENTRY" = "site" ]; then \
    pnpm --filter openclaw-vite build:site; \
  else \
    pnpm --filter openclaw-vite exec vite build; \
  fi

ENV NODE_ENV=production

WORKDIR /app/apps/vite

EXPOSE 4173

ENV PORT=4173

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["/bin/bash", "-lc", "app_port=\"${PORT:-4173}\"; if [ \"${APP_ENV:-}\" = \"development\" ]; then export NODE_ENV=development; server_cmd=(pnpm exec vite --host 0.0.0.0 --port \"$app_port\"); else server_cmd=(pnpm exec vite preview --host 0.0.0.0 --port \"$app_port\"); fi; exec \"${server_cmd[@]}\""]
