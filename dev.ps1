#!/usr/bin/env pwsh
$ErrorActionPreference = "Stop"

$InContainer = Test-Path "/.dockerenv"
$Cmd = if ($args.Count -gt 0) { $args[0] } else { "help" }
$Rest = if ($args.Count -gt 1) { $args[1..($args.Count - 1)] } else { @() }

function Invoke-Cli([string]$Script) {
  if ($InContainer) {
    sh -eu -c $Script
  } else {
    docker compose --profile tools run --rm cli sh -eu -c $Script
  }
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

function Require-HostDocker([string]$Name) {
  if ($InContainer) {
    Write-Host "You are inside the Dev Container (/.dockerenv detected)."
    Write-Host "Run '$Name' on the host machine to manage Docker Compose services."
    Write-Host "Active URLs (when started on host): Web http://localhost:3000 | API http://localhost:3001 | Emulator http://localhost:9099"
    exit 0
  }
}

switch ($Cmd) {
  "up" { Require-HostDocker "./dev.ps1 up"; docker compose up --build @Rest; exit $LASTEXITCODE }
  "up:d" { Require-HostDocker "./dev.ps1 up:d"; docker compose up -d --build @Rest; exit $LASTEXITCODE }
  "down" { Require-HostDocker "./dev.ps1 down"; docker compose down @Rest; exit $LASTEXITCODE }
  "logs" { Require-HostDocker "./dev.ps1 logs"; docker compose logs -f @Rest; exit $LASTEXITCODE }
  "ps" { Require-HostDocker "./dev.ps1 ps"; docker compose ps @Rest; exit $LASTEXITCODE }
  "shell" {
    if ($InContainer) { bash } else { docker compose --profile tools run --rm -it cli bash }
    exit $LASTEXITCODE
  }
  "prod" {
    Require-HostDocker "./dev.ps1 prod"
    docker compose --profile prod up --build postgres firebase-auth migrate api-prod web-prod @Rest
    exit $LASTEXITCODE
  }
  "check" {
    Invoke-Cli "cd /workspace/apps/api && GOWORK=off golangci-lint fmt --diff && GOWORK=off golangci-lint run && cd /workspace/apps/web && pnpm exec vp check && pnpm run check:arch"
  }
  "check:fix" {
    Invoke-Cli "cd /workspace/apps/api && GOWORK=off golangci-lint fmt && GOWORK=off golangci-lint run --fix && cd /workspace/apps/web && pnpm exec vp check --fix"
  }
  "build" {
    Invoke-Cli "cd /workspace/apps/api && GOWORK=off CGO_ENABLED=0 go build -o /tmp/api-check ./cmd/api && cd /workspace/apps/web && pnpm run build"
  }
  "test" {
    Invoke-Cli "cd /workspace/apps/api && GOWORK=off go test -race -count=1 ./... && cd /workspace/apps/web && pnpm run test"
  }
  "test:cov" {
    Invoke-Cli "cd /workspace/apps/api && ./scripts/check-coverage.sh && cd /workspace/apps/web && pnpm run test:cov"
  }
  "test:api" { Invoke-Cli "cd /workspace/apps/api && ./scripts/check-coverage.sh" }
  "test:web" { Invoke-Cli "cd /workspace/apps/web && pnpm run test:cov" }
  "test:web:watch" {
    if ($InContainer) {
      sh -eu -c "cd /workspace/apps/web && pnpm exec vp test --watch"
    } else {
      docker compose --profile tools run --rm -it cli sh -eu -c "cd /workspace/apps/web && pnpm exec vp test --watch"
    }
    exit $LASTEXITCODE
  }
  "test:int" {
    Require-HostDocker "./dev.ps1 test:int"
    docker compose -f compose.yaml -f compose.test.yaml run --rm cli-test sh -eu -c "cd /workspace/apps/api && GOWORK=off go test -race -tags=integration -p 1 -count=1 -v ./..."
    exit $LASTEXITCODE
  }
  "test:ssr" { Invoke-Cli "cd /workspace/apps/web && pnpm run build && pnpm run test:ssr" }
  "test:fuzz" { Invoke-Cli "cd /workspace/apps/api && ./scripts/run-fuzz.sh 5s" }
  "test:mutate" {
    Invoke-Cli "cd /workspace/apps/api && ./scripts/run-gremlins-diff.sh origin/main && cd /workspace/apps/web && NODE_OPTIONS=--max-old-space-size=2048 pnpm run test:mutate"
  }
  "test:mutate:full" {
    Invoke-Cli "cd /workspace/apps/api && mkdir -p reports && GOWORK=off gremlins unleash --schemata && cd /workspace/apps/web && NODE_OPTIONS=--max-old-space-size=2048 pnpm run test:mutate:full"
  }
  "test:mutate:api" {
    $Extra = $Rest -join " "
    Invoke-Cli "cd /workspace/apps/api && mkdir -p reports && GOWORK=off gremlins unleash --schemata $Extra"
  }
  "test:mutate:web" {
    if ($Rest.Count -gt 0) {
      $Target = $Rest[0]
      Invoke-Cli "cd /workspace/apps/web && NODE_OPTIONS=--max-old-space-size=2048 pnpm exec stryker run --incremental -m '$Target'"
    } else {
      Invoke-Cli "cd /workspace/apps/web && NODE_OPTIONS=--max-old-space-size=2048 pnpm run test:mutate"
    }
  }
  "sqlc" { Invoke-Cli "cd /workspace/apps/api && sqlc generate" }
  "openapi:gen" {
    Invoke-Cli "cd /workspace/apps/api && GOWORK=off go run ./cmd/api --export-openapi /workspace/contracts/openapi.json && cd /workspace/apps/web && pnpm run openapi:gen"
  }
  "db:add" {
    if ($Rest.Count -lt 1) { Write-Error "Usage: ./dev.ps1 db:add <migration_name>"; exit 1 }
    $Ts = (Get-Date).ToUniversalTime().ToString("yyyyMMddHHmmss")
    $File = "apps/api/db/migrations/${Ts}_$($Rest[0]).sql"
    New-Item -ItemType Directory -Force -Path "apps/api/db/migrations" | Out-Null
    Set-Content -Path $File -Value "-- +goose Up`n`n-- +goose Down`n"
    Write-Host "Created $File"
  }
  "db:migrate" { Invoke-Cli "cd /workspace/apps/api && GOWORK=off go run ./cmd/api --migrate" }
  "db:seed" { Invoke-Cli "cd /workspace/apps/api && GOWORK=off go run ./cmd/api --seed" }
  "ui:add" {
    if ($Rest.Count -lt 1) { Write-Error "Usage: ./dev.ps1 ui:add <component...>"; exit 1 }
    $Comps = $Rest -join " "
    Invoke-Cli "cd /workspace/apps/web && pnpm dlx shadcn@latest add $Comps"
  }
  "verify" {
    Invoke-Cli @"
cd /workspace/apps/api
GOWORK=off golangci-lint fmt --diff
GOWORK=off golangci-lint run
sqlc generate
git -C /workspace diff --exit-code apps/api/internal/features/
GOWORK=off go run ./cmd/api --export-openapi /workspace/contracts/openapi.json
git -C /workspace diff --exit-code contracts/openapi.json
./scripts/check-coverage.sh
./scripts/run-fuzz.sh 5s
cd /workspace/apps/web
pnpm exec vp check
pnpm run check:arch
pnpm run openapi:gen
git -C /workspace diff --exit-code apps/web/src/shared/api/gen/
pnpm run test:cov
pnpm run build
pnpm run test:ssr
"@
    if (-not $InContainer) {
      docker compose -f compose.yaml -f compose.test.yaml run --rm cli-test sh -eu -c "cd /workspace/apps/api && GOWORK=off go test -race -tags=integration -p 1 -count=1 ./..."
      if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
    Invoke-Cli "cd /workspace/apps/api && ./scripts/run-gremlins-diff.sh origin/main && cd /workspace/apps/web && NODE_OPTIONS=--max-old-space-size=2048 pnpm run test:mutate"
  }
  default {
    Write-Host "TodoList Docker-First CLI (./dev.ps1)"
    Write-Host "Commands: up, up:d, down, logs, ps, shell, prod, check, check:fix, build, test, test:cov, test:api, test:web, test:web:watch, test:int, test:ssr, test:fuzz, test:mutate, test:mutate:full, test:mutate:api, test:mutate:web, sqlc, openapi:gen, db:add, db:migrate, db:seed, ui:add, verify"
  }
}
