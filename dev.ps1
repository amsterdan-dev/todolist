param(
  [Parameter(Position = 0)]
  [string]$Command = "help",
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$Rest = @()
)

$ErrorActionPreference = "Stop"

function Invoke-Logged {
  param([string]$Exe, [string[]]$ArgsList)
  Write-Host ("+ {0} {1}" -f $Exe, ($ArgsList -join " ")) -ForegroundColor DarkGray
  & $Exe @ArgsList
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

function Invoke-Pnpm {
  param([string[]]$ArgsList)
  if (Test-Path "/.dockerenv") {
    Invoke-Logged "pnpm" $ArgsList
  } else {
    Invoke-Logged "docker" (@("compose", "run", "--rm", "cli", "pnpm") + $ArgsList)
  }
}

switch ($Command) {
  "up" { Invoke-Logged "docker" (@("compose", "up") + $Rest) }
  "up:d" { Invoke-Logged "docker" (@("compose", "up", "-d") + $Rest) }
  "down" { Invoke-Logged "docker" (@("compose", "down") + $Rest) }
  "logs" { Invoke-Logged "docker" (@("compose", "logs", "-f") + $Rest) }
  "ps" { Invoke-Logged "docker" (@("compose", "ps") + $Rest) }
  "shell" { Invoke-Logged "docker" (@("compose", "run", "--rm", "cli", "bash") + $Rest) }
  "install" { Invoke-Pnpm (@("install") + $Rest) }
  { $_ -in @("check", "check:fix", "lint", "fmt", "fmt:check", "arch", "test", "build", "verify", "db:generate", "db:migrate", "db:seed", "ui:add") } {
    Invoke-Pnpm (@($Command) + $Rest)
  }
  "test:int" {
    if (Test-Path "/.dockerenv") {
      Invoke-Logged "pnpm" (@("test:int") + $Rest)
    } else {
      Invoke-Logged "docker" (@("compose", "-f", "compose.yaml", "-f", "compose.test.yaml", "run", "--rm", "cli-test", "pnpm", "test:int") + $Rest)
    }
  }
  "pnpm" { Invoke-Pnpm $Rest }
  "prod" {
    if ($Rest.Count -eq 0) {
      Invoke-Logged "docker" @("compose", "--profile", "prod", "up", "--build", "postgres", "migrate", "api-prod", "web-prod")
    } else {
      Invoke-Logged "docker" (@("compose", "--profile", "prod", "up", "--build") + $Rest)
    }
  }
  { $_ -in @("help", "-h", "--help") } {
    Write-Host @"
Usage: .\dev.ps1 <command> [args...]

Environment:
  up | up:d | down | logs [svc] | ps | shell | prod

Dependencies & Quality:
  install | check | check:fix | arch | test | test:int | build | verify

Database & UI:
  db:generate | db:migrate | db:seed | ui:add <component>

Escape hatch:
  pnpm <args...>   Run any pnpm command inside the container
"@
  }
  default {
    Write-Error "Unknown command: $Command (run '.\dev.ps1 help')"
    exit 1
  }
}
