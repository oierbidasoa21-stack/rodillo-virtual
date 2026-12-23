# Rodillo Virtual as a static site: built with Node, served by nginx without root.
# docker build -t rodillo-virtual . && docker run -p 8080:8080 rodillo-virtual
# Only the example athlete goes into the image (config/*.local.json is excluded).

FROM node:25-alpine@sha256:bdf2cca6fe3dabd014ea60163eca3f0f7015fbd5c7ee1b0e9ccb4ced6eb02ef4 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Served at the root of the container, not under /rodillo-virtual/ as on GitHub Pages.
ARG BASE_PATH=/
ENV BASE_PATH=${BASE_PATH}
# Optional Supabase project (Datos en Supabase): both public, never the service_role key.
# Without them the image is the local-only app, as before.
ARG VITE_SUPABASE_URL=
ARG VITE_SUPABASE_ANON_KEY=
ENV VITE_SUPABASE_URL=${VITE_SUPABASE_URL} VITE_SUPABASE_ANON_KEY=${VITE_SUPABASE_ANON_KEY}
RUN npm run build

# nginx-unprivileged runs as the nginx user (uid 101), listens on 8080 and keeps
# its pid and temporary files in /tmp, so the container can run read-only.
FROM nginxinc/nginx-unprivileged:1.31-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e
# Alpine fixes reach the package mirror before a new base image is published:
# apply them at build time (Trivy in CI fails on a fixable critical one), and
# drop curl, which nothing in the image needs (the healthcheck uses wget).
USER root
RUN apk upgrade --no-cache && apk del --no-cache curl
USER 101
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
# The build's copy of docker/security-headers.conf, with the Supabase origin if configured.
COPY --from=build /app/dist-nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
