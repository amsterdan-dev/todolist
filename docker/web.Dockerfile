# syntax=docker/dockerfile:1

FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH="${PNPM_HOME}:${PATH}"
RUN npm install -g pnpm@10.34.10
WORKDIR /app

FROM base AS pruner
COPY . .
RUN pnpm dlx turbo@2.11.18 prune @todolist/web --docker

FROM base AS builder
ARG ENABLE_REDACT=true
ENV ENABLE_REDACT=${ENABLE_REDACT}
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm config set store-dir /pnpm/store && \
    pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm --filter @todolist/contracts build && \
    pnpm --filter @todolist/web build

FROM node:24-slim AS runner
ENV NODE_ENV=production
ENV APP_ENV=production
ENV HOST=::
ENV PORT=3000
WORKDIR /app

COPY --from=builder --chown=node:node /app/apps/web/.output ./.output

USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
