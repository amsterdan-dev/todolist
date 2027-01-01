# syntax=docker/dockerfile:1.7

ARG GO_VERSION=1.27.5
ARG NODE_VERSION=26
ARG PNPM_VERSION=10.34.11
ARG GOLANGCI_LINT_VERSION=v2.16.0
ARG SQLC_VERSION=v1.32.0
ARG GREMLINS_VERSION=v0.10.0
ARG AIR_VERSION=v1.68.0
ARG GOPLS_VERSION=v0.25.0
ARG FIREBASE_TOOLS_VERSION=16.0.1

# -----------------------------------------------------------------------------
# Official golangci-lint binary (>= v2.15 required for Go 1.27; never `go install`)
# -----------------------------------------------------------------------------
FROM golangci/golangci-lint:${GOLANGCI_LINT_VERSION} AS golangci-lint-bin

# -----------------------------------------------------------------------------
# node-base: Node 26 LTS on Debian 13 Trixie (no Corepack, no Chromium)
# -----------------------------------------------------------------------------
FROM node:${NODE_VERSION}-slim AS node-base
ARG PNPM_VERSION

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates git tini \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g "pnpm@${PNPM_VERSION}" \
    && npm cache clean --force \
    && usermod -l dev -d /home/dev -m node \
    && groupmod -n dev node \
    && mkdir -p /pnpm-store /workspace /workspace/apps/web/node_modules /home/dev/.cache /home/dev/.local/share/pnpm \
    && chown -R 1000:1000 /pnpm-store /workspace /home/dev

ENV PNPM_HOME=/home/dev/.local/share/pnpm \
    PNPM_STORE_DIR=/pnpm-store \
    XDG_CACHE_HOME=/home/dev/.cache

WORKDIR /workspace
USER dev

# -----------------------------------------------------------------------------
# go-base: Go 1.27.5 on Debian 13 Trixie (glibc + gcc for `go test -race`)
# -----------------------------------------------------------------------------
FROM golang:${GO_VERSION}-trixie AS go-base
ARG SQLC_VERSION
ARG GREMLINS_VERSION
ARG AIR_VERSION
ARG GOPLS_VERSION

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates git bash tini \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd -g 1000 dev \
    && useradd -m -u 1000 -g 1000 -s /bin/bash dev

ENV GOBIN=/usr/local/bin \
    GOPATH=/go \
    GOCACHE=/home/dev/.cache/go-build \
    XDG_CACHE_HOME=/home/dev/.cache

COPY --from=golangci-lint-bin /usr/bin/golangci-lint /usr/local/bin/golangci-lint

RUN go install "github.com/sqlc-dev/sqlc/cmd/sqlc@${SQLC_VERSION}" \
    && go install "github.com/go-gremlins/gremlins/cmd/gremlins@${GREMLINS_VERSION}" \
    && go install "github.com/air-verse/air@${AIR_VERSION}" \
    && go install "golang.org/x/tools/gopls@${GOPLS_VERSION}" \
    && mkdir -p /go/pkg/mod /go/pkg/sumdb /home/dev/.cache/go-build /home/dev/.cache/golangci-lint /tmp/air /workspace \
    && chown -R 1000:1000 /go/pkg /home/dev /tmp/air /workspace

WORKDIR /workspace
USER dev

# -----------------------------------------------------------------------------
# api-dev: Go 1.27 backend dev container with Air hot reload
# -----------------------------------------------------------------------------
FROM go-base AS api-dev
WORKDIR /workspace/apps/api
EXPOSE 3001
ENTRYPOINT ["/usr/bin/tini", "--"]

# -----------------------------------------------------------------------------
# web-dev: Node 26 LTS + pnpm + Vite+ dev container
# -----------------------------------------------------------------------------
FROM node-base AS web-dev
WORKDIR /workspace/apps/web
EXPOSE 3000
ENTRYPOINT ["/usr/bin/tini", "--"]

# -----------------------------------------------------------------------------
# firebase-emulator: Pure Node.js Firebase Auth Emulator (no Java/JRE!)
# -----------------------------------------------------------------------------
FROM node-base AS firebase-emulator
ARG FIREBASE_TOOLS_VERSION
USER root
RUN npm install -g "firebase-tools@${FIREBASE_TOOLS_VERSION}" \
    && npm cache clean --force \
    && mkdir -p /home/dev/.cache/firebase /workspace/.firebase \
    && chown -R 1000:1000 /home/dev/.cache /workspace/.firebase
USER dev
WORKDIR /workspace
EXPOSE 9099
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["firebase", "emulators:start", "--only", "auth", "--project", "demo-todolist"]

# -----------------------------------------------------------------------------
# workspace: Unified CLI & Dev Container (inherits go-base for gcc/-race + Node/pnpm)
# -----------------------------------------------------------------------------
FROM go-base AS workspace
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends libstdc++6 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=node-base /usr/local/bin/node /usr/local/bin/node
COPY --from=node-base /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -sf ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -sf ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && ln -sf ../lib/node_modules/pnpm/bin/pnpm.cjs /usr/local/bin/pnpm \
    && ln -sf ../lib/node_modules/pnpm/bin/pnpx.cjs /usr/local/bin/pnpx \
    && mkdir -p /pnpm-store /workspace/apps/web/node_modules /home/dev/.local/share/pnpm \
    && chown -R 1000:1000 /pnpm-store /workspace/apps/web/node_modules /home/dev/.local
ENV PNPM_HOME=/home/dev/.local/share/pnpm \
    PNPM_STORE_DIR=/pnpm-store
USER dev
WORKDIR /workspace
ENTRYPOINT ["/usr/bin/tini", "--"]
