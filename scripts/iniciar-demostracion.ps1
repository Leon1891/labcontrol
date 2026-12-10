<#
.SYNOPSIS
  Abre el ENTORNO DE DEMOSTRACIÓN de LabControl (acceso directo «LabControl - Demostración»).

.DESCRIPTION
  Inicia un segundo servidor en http://127.0.0.1:3100 conectado a la base AISLADA
  labcontrol_pruebas, con datos SINTÉTICOS para mostrar el uso, las incidencias y los reportes
  sin tocar el inventario real. Todas sus pantallas muestran la franja «Entorno de PRUEBAS».
  Se usa 127.0.0.1 (y no localhost) para que su sesión no se mezcle con la del sistema real.
  Se detiene con «Detener LabControl».
#>
param([switch]$SinNavegador)

$ErrorActionPreference = 'Continue'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
try { $Host.UI.RawUI.WindowTitle = 'LabControl UNAH - demostración (datos de prueba)' } catch { }

$PUERTO = 3100
$BASE = 'labcontrol_pruebas'
$estadoDir = Join-Path $raiz '.labcontrol'
$pidArchivo = Join-Path $estadoDir 'demostracion.pid'
$log = Join-Path $estadoDir 'demostracion.log'
New-Item -ItemType Directory -Force $estadoDir | Out-Null

function Falla([string]$t) {
  Write-Host "`nNo se pudo abrir la demostración: $t" -ForegroundColor Red
  Read-Host 'Pulse Enter para cerrar'
  exit 1
}
function Responde {
  # Solo cuenta si responde LabControl (no otro programa que use el mismo puerto).
  try {
    $r = Invoke-WebRequest "http://127.0.0.1:$PUERTO/api/salud" -UseBasicParsing -TimeoutSec 4
    return ($r.StatusCode -eq 200 -and $r.Content -match '"servicio"\s*:\s*"labcontrol"')
  } catch { return $false }
}
function UrlBase([string]$variable) {
  $linea = Get-Content (Join-Path $raiz '.env') | Where-Object { $_ -match "^$variable=" } | Select-Object -First 1
  return ($linea -replace "^$variable=", '') -replace '/labcontrol$', "/$BASE"
}

Write-Host 'LabControl UNAH - ENTORNO DE DEMOSTRACIÓN' -ForegroundColor Yellow
Write-Host 'Base aislada con datos sintéticos; el inventario real no se modifica.' -ForegroundColor Gray

if (Responde) {
  if (-not $SinNavegador) { Start-Process "http://127.0.0.1:$PUERTO" }
  Write-Host 'La demostración ya está abierta.' -ForegroundColor Green
  Start-Sleep 3; exit 0
}
if (-not (Test-Path (Join-Path $raiz '.next\BUILD_ID'))) { Falla 'primero inicie LabControl con el acceso directo «LabControl UNAH» (compila el sistema).' }

docker info *> $null
if ($LASTEXITCODE -ne 0) { Falla 'Docker Desktop no está en ejecución. Ábralo o use primero «LabControl UNAH».' }
docker compose up -d db mail *> $null
for ($i = 0; $i -lt 45; $i++) { if ((docker inspect -f '{{.State.Health.Status}}' labcontrol-db 2>$null) -eq 'healthy') { break }; Start-Sleep 2 }

$env:DATABASE_URL = UrlBase 'DATABASE_URL'
$env:MIGRATION_DATABASE_URL = UrlBase 'MIGRATION_DATABASE_URL'
if ($env:DATABASE_URL -notmatch "/$BASE$") { Falla 'no se pudo construir la conexión a la base de pruebas.' }

Write-Host "`n> Preparando la base de pruebas..." -ForegroundColor Cyan
$existe = ("select 1 from pg_database where datname = '$BASE'" | docker exec -i labcontrol-db sh -c 'psql -U "$POSTGRES_USER" -d postgres -At') -eq '1'
if (-not $existe) { & node node_modules/tsx/dist/cli.mjs scripts/crear-base.ts $BASE | Out-Null }
& npx.cmd prisma migrate deploy *> $log
if ($LASTEXITCODE -ne 0) { Falla "migraciones de la base de pruebas (ver $log)." }
& node node_modules/tsx/dist/cli.mjs prisma/seed.ts *>> $log
& node node_modules/tsx/dist/cli.mjs scripts/sembrar-pruebas.ts *>> $log
if ($LASTEXITCODE -ne 0) { Falla "datos sintéticos (ver $log)." }

$env:APP_URL = "http://127.0.0.1:$PUERTO"
$env:COOKIE_SEGURA = 'false'
$env:ADMIN_CORREO_PRESENTACION = ''
$env:NODE_ENV = 'production'
$next = Join-Path $raiz 'node_modules\next\dist\bin\next'
$p = Start-Process -FilePath 'node' -ArgumentList "`"$next`" start -p $PUERTO" -WorkingDirectory $raiz -WindowStyle Hidden `
  -RedirectStandardOutput $log -RedirectStandardError (Join-Path $estadoDir 'demostracion-errores.log') -PassThru
Set-Content -Path $pidArchivo -Value $p.Id -Encoding ASCII
for ($i = 0; $i -lt 60; $i++) { Start-Sleep 1; if ($p.HasExited) { break }; if (Responde) { break } }
if (-not (Responde)) { Falla 'el servidor de demostración no respondió (ver demostracion-errores.log).' }

if (-not $SinNavegador) { Start-Process "http://127.0.0.1:$PUERTO" }
Write-Host "`nDemostración abierta en http://127.0.0.1:$PUERTO" -ForegroundColor Green
Write-Host '  Cuenta sintética de administrador: jefatura.demo@unah.edu.hn' -ForegroundColor White
Write-Host '  Cuenta sintética de ingeniero:     ingeniero.demo@unah.edu.hn' -ForegroundColor White
Write-Host '  El código de acceso llega al buzón local http://localhost:8025' -ForegroundColor Gray
Write-Host '  Para cerrarla use «Detener LabControl».' -ForegroundColor Gray
Start-Sleep 25
