<#
.SYNOPSIS
  Inicia LabControl en esta computadora: base de datos, buzón de pruebas y servidor.
  No modifica configuraciones del sistema. Cierre la ventana para detener el servidor.
#>
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
$Host.UI.RawUI.WindowTitle = 'LabControl - servidor (no cerrar)'

function Paso([string]$t) { Write-Host "`n> $t" -ForegroundColor Cyan }

Write-Host 'LabControl · Sistema de Gestión de Laboratorios' -ForegroundColor White

Paso 'Comprobando Docker Desktop...'
docker info *> $null
if ($LASTEXITCODE -ne 0) {
  $dd = Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\Docker Desktop.exe'
  if (-not (Test-Path $dd)) { $dd = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe' }
  if (Test-Path $dd) { Start-Process $dd; Write-Host 'Iniciando Docker Desktop (puede tardar un minuto)...' }
  for ($i = 0; $i -lt 90; $i++) { Start-Sleep 2; docker info *> $null; if ($LASTEXITCODE -eq 0) { break } }
  if ($LASTEXITCODE -ne 0) { Write-Host 'Docker no está en ejecución. Abra Docker Desktop e intente de nuevo.' -ForegroundColor Red; Read-Host 'Pulse Enter para salir'; exit 1 }
}

if (-not (Test-Path (Join-Path $raiz '.env'))) {
  Paso 'Creando configuración local (.env)...'
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'configurar-entorno.ps1')
}

Paso 'Iniciando base de datos y buzón de pruebas...'
docker compose up -d | Out-Null
for ($i = 0; $i -lt 30; $i++) { if ((docker inspect -f '{{.State.Health.Status}}' labcontrol-db) -eq 'healthy') { break }; Start-Sleep 2 }

if (-not (Test-Path (Join-Path $raiz 'node_modules'))) { Paso 'Instalando dependencias...'; npm.cmd install }
Paso 'Aplicando migraciones...'
npx.cmd prisma migrate deploy | Out-Null
npx.cmd prisma db seed | Out-Null

$enUso = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if ($enUso) {
  Paso 'LabControl ya está en ejecución.'
  Start-Process 'http://localhost:3000'; Start-Process 'http://localhost:8025'
  Start-Sleep 3; exit 0
}

if (-not (Test-Path (Join-Path $raiz '.next\BUILD_ID'))) { Paso 'Compilando (solo la primera vez)...'; npm.cmd run build }

Paso 'Iniciando servidor en http://localhost:3000 ...'
Write-Host '  Códigos de acceso: http://localhost:8025' -ForegroundColor Gray
Write-Host '  Para detener: cierre esta ventana o pulse Ctrl+C.' -ForegroundColor Gray
Start-Job { Start-Sleep 6; Start-Process 'http://localhost:3000'; Start-Process 'http://localhost:8025' } | Out-Null
npm.cmd start
