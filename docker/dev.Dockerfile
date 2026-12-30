# syntax=docker/dockerfile:1

FROM node:24-slim

ARG UID=1000
ARG GID=1000
ARG PNPM_VERSION=10.34.10

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    git \
    openssh-client \
    procps \
  && rm -rf /var/lib/apt/lists/*

RUN npm install -g "pnpm@${PNPM_VERSION}"

# Align non-root "node" user with host UID/GID when needed on Linux
RUN set -eux; \
  if [ "$GID" != "$(id -g node)" ]; then groupmod -o -g "$GID" node; fi; \
  if [ "$UID" != "$(id -u node)" ]; then usermod -o -u "$UID" -g "$GID" node; fi

# Unify pnpm store inside the root node_modules volume to avoid EXDEV hardlink errors
ENV npm_config_store_dir=/workspace/node_modules/.pnpm-store
ENV npm_config_confirm_modules_purge=false
ENV PNPM_HOME=/home/node/.local/share/pnpm
ENV PATH="/workspace/node_modules/.bin:${PNPM_HOME}:${PATH}"

# Pre-create workspace node_modules mount points owned by "node" to avoid EACCES
RUN mkdir -p \
    /workspace/node_modules/.pnpm-store \
    /workspace/apps/api/node_modules \
    /workspace/apps/web/node_modules \
    /workspace/packages/contracts/node_modules \
    /workspace/packages/tsconfig/node_modules \
    /home/node/.local/share/pnpm \
    /home/node/.cache \
  && chown -R node:node /workspace /home/node

USER node
WORKDIR /workspace
