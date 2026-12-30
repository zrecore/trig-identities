# syntax=docker/dockerfile:1
# Builds and serves the app. Nothing GPU-related runs in a container: browser tests run on the host against the
# `preview` service (PLAN.md §3.1). Stages:
#   deps     locked dependency install (cached)
#   check    format, lint, typecheck, unit tests — the build cannot happen unless these pass
#   build    production bundle → /app/dist
#   dev      Vite dev server with hot reload (source bind-mounted by compose)
#   runtime  unprivileged nginx serving dist/ (read-only, no capabilities)
# Base images are pinned by digest; update both the tag and the digest together.
ARG NODE_IMAGE=node:24.18.0-slim@sha256:6f7b03f7c2c8e2e784dcf9295400527b9b1270fd37b7e9a7285cf83b6951452d
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.29-alpine@sha256:0c79d56aee561a1d81c63f00eee5fb5fe29279560cdc55e91425133104c7fbe6

# ---------- deps ----------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    npm_config_fund=false \
    npm_config_audit=false
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm,sharing=locked npm ci --ignore-scripts

# ---------- check ----------
FROM deps AS check
COPY . .
RUN npm run format:check \
 && npm run lint \
 && npm run typecheck \
 && node scripts/test-count.ts

# ---------- build ----------
FROM check AS build
RUN npx vite build

# ---------- dev ----------
FROM deps AS dev
# Full source (configs included); compose bind-mounts src/ and index.html over it for hot reload.
COPY . .
RUN chown -R node:node /app
USER node
EXPOSE 5173
CMD ["npx", "vite", "--host", "0.0.0.0", "--port", "5173"]

# ---------- runtime ----------
FROM ${NGINX_IMAGE} AS runtime
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
