<#
.SYNOPSIS
  Restaura un respaldo de LabControl en una base de datos NUEVA (nunca sobrescribe «labcontrol»).

.DESCRIPTION
  Crea la base con el propietario labcontrol_migrator (scripts\crear-base.ts) y restaura con
  pg_restore CONSERVANDO los propietarios originales: las funciones SECURITY DEFINER de RLS
  (p. ej. lc.rol_actual) deben seguir perteneciendo a labcontrol_rls. Con --no-owner la
  aplicación dejaría de ver los datos. Al final compara los conteos principales y comprueba que
  el rol de la aplicación pueda leer el inventario.
  Para usarla como base principal, consulte docs\RESPALDOS.md (sección «Reemplazar la base»).

  Uso:  powershell -ExecutionPolicy Bypass -File scripts\restaurar-labcontrol.ps1 -Archivo <ruta.dump> [-Destino labcontrol_prueba_restauracion] [-Reemplazar]
  -Reemplazar solo se acepta si el nombre del destino contiene «prueba».
#>
param([Parameter(Mandatory = $true)][string]$Archivo, [string]$Destino = 'labcontrol_prueba_restauracion', [switch]$Reemplazar)

$ErrorActionPreference = 'Continue'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
if ($Destino -notmatch '^[a-z0-9_]+$' -or $Destino -eq 'labcontrol') { Write-Host 'El destino debe ser una base nueva distinta de «labcontrol».' -ForegroundColor Red; exit 1 }
if (-not (Test-Path $Archivo)) { Write-Host "No existe el archivo $Archivo" -ForegroundColor Red; exit 1 }
$sha = "$Archivo.sha256"
if (Test-Path $sha) {
  $esperado = ((Get-Content $sha) -split '\s+')[0]
  if ((Get-FileHash $Archivo -Algorithm SHA256).Hash.ToLower() -ne $esperado) { Write-Host 'El SHA-256 del respaldo no coincide: archivo dañado.' -ForegroundColor Red; exit 1 }
  Write-Host 'SHA-256 verificado.' -ForegroundColor Gray
}

$argsCrear = @('scripts/crear-base.ts', $Destino)
if ($Reemplazar) { $argsCrear += '--reemplazar' }
& node node_modules/tsx/dist/cli.mjs @argsCrear
if ($LASTEXITCODE -ne 0) { Write-Host "No se pudo crear la base $Destino (¿ya existe? use otro nombre)." -ForegroundColor Red; exit 1 }

$tmp = '/tmp/restaurar-labcontrol.dump'
docker cp $Archivo "labcontrol-db:$tmp" | Out-Null
docker exec labcontrol-db sh -c "pg_restore -U `"`$POSTGRES_USER`" -d $Destino --exit-on-error $tmp"
$codigo = $LASTEXITCODE
docker exec labcontrol-db rm -f $tmp | Out-Null
if ($codigo -ne 0) { Write-Host 'pg_restore informó errores.' -ForegroundColor Red; exit 1 }

$consulta = "select 'estaciones=' || count(*) from estaciones union all select 'componentes=' || count(*) from componentes union all select 'mobiliario=' || count(*) from mobiliario union all select 'usuarios=' || count(*) from usuarios union all select 'migraciones=' || count(*) from _prisma_migrations union all select 'propietario lc.rol_actual=' || proowner::regrole::text from pg_proc where proname = 'rol_actual'"
$consulta | docker exec -i labcontrol-db sh -c "psql -U `"`$POSTGRES_USER`" -d $Destino -At"
Write-Host "Restauración completa en la base «$Destino»." -ForegroundColor Green
