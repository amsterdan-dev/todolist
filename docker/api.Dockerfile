# syntax=docker/dockerfile:1

FROM node:26-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH="${PNPM_HOME}:${PATH}"
RUN npm install -g pnpm@10.34.10
WORKDIR /app

FROM base AS pruner
COPY . .
RUN pnpm dlx turbo@2.11.18 prune @todolist/api --docker

FROM base AS builder
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm config set store-dir /pnpm/store && \
    pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm --filter @todolist/contracts build && \
    pnpm --filter @todolist/api build && \
    pnpm --filter @todolist/api --prod deploy --legacy /prod/api

FROM node:26-slim AS runner
ENV NODE_ENV=production
ENV APP_ENV=production
ENV HOST=::
ENV PORT=3001
WORKDIR /app

COPY --from=builder --chown=node:node /prod/api/package.json ./package.json
COPY --from=builder --chown=node:node /prod/api/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/apps/api/dist ./dist
COPY --from=builder --chown=node:node /app/apps/api/migrations ./migrations

USER node
EXPOSE 3001
CMD ["node", "dist/main/server.js"]
