<#
.SYNOPSIS
  Prepara LabControl por primera vez en la computadora de una colaboradora.
.DESCRIPTION
  Comprueba Git, Node.js y Docker; instala dependencias con npm ci; genera .env con
  secretos aleatorios (si no existe); inicia PostgreSQL y Mailpit; aplica migraciones,
  carga datos sintéticos y ejecuta las pruebas rápidas. No modifica configuraciones
  del sistema ni instala programas.
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\preparar-entorno.ps1
#>
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz

function Paso([string]$t) { Write-Host "`n> $t" -ForegroundColor Cyan }
function Fallo([string]$t) { Write-Host "ERROR: $t" -ForegroundColor Red; exit 1 }
function Ejecutar([string]$exe, [string[]]$argumentos) {
  & $exe @argumentos
  if ($LASTEXITCODE -ne 0) { Fallo "Falló: $exe $($argumentos -join ' ')" }
}

Paso 'Comprobando herramientas'
foreach ($h in 'git', 'node', 'npm.cmd', 'docker') {
  if (-not (Get-Command $h -ErrorAction SilentlyContinue)) { Fallo "No se encontró '$h'. Revise docs/INSTALACION_WINDOWS.md." }
}
$node = (node -v).TrimStart('v')
if ([version]$node -lt [version]'20.9.0') { Fallo "Node.js $node es antiguo; instale Node.js 24 LTS." }
Write-Host "Git $((git --version) -replace 'git version ','') · Node.js $node · npm $(npm.cmd -v)"
if (-not (git config user.name) -or -not (git config user.email)) {
  Write-Host 'Aviso: configure su identidad de Git (ver docs/GUIA_GIT.md, sección 1).' -ForegroundColor Yellow
}
Write-Host "Rama actual: $(git branch --show-current)"

docker info *> $null
if ($LASTEXITCODE -ne 0) { Fallo 'Docker Desktop no está en ejecución. Ábralo, espere a que diga "Engine running" y repita.' }

Paso 'Instalando dependencias (npm ci)'
if (-not (Test-Path .env)) {
  # prisma.config.ts necesita .env durante la instalación (prisma generate)
  Ejecutar 'powershell' @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $PSScriptRoot 'configurar-entorno.ps1'))
}
Ejecutar 'npm.cmd' @('ci')

Paso 'Iniciando PostgreSQL y el buzón de pruebas (Docker)'
Ejecutar 'docker' @('compose', 'up', '-d', '--wait')

Paso 'Aplicando migraciones y datos sintéticos'
Ejecutar 'npm.cmd' @('run', 'db:migrate')
Ejecutar 'npm.cmd' @('run', 'db:seed')

Paso 'Pruebas rápidas'
Ejecutar 'npm.cmd' @('run', 'typecheck')
Ejecutar 'npm.cmd' @('test')
Ejecutar 'npm.cmd' @('run', 'test:rls')

Write-Host "`nListo. Inicie el sistema con:  npm.cmd run dev" -ForegroundColor Green
Write-Host 'Aplicación: http://localhost:3000   ·   Buzón de pruebas: http://localhost:8025'
