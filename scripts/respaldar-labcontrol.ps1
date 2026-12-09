<#
.SYNOPSIS
  Respaldo de la base de datos local de LabControl (pg_dump, formato custom).

.DESCRIPTION
  Guarda el archivo en datos-privados\respaldos\ (carpeta excluida de Git) y verifica que sea
  legible con pg_restore --list. Los respaldos contienen el inventario institucional y correos:
  nunca los suba al repositorio público.

  Uso:  powershell -ExecutionPolicy Bypass -File scripts\respaldar-labcontrol.ps1 [-Base labcontrol] [-Etiqueta antes-de-x]
#>
param([string]$Base = 'labcontrol', [string]$Etiqueta = '')

$ErrorActionPreference = 'Continue'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
if ($Base -notmatch '^[a-z0-9_]+$') { Write-Host 'Nombre de base no válido.' -ForegroundColor Red; exit 1 }
if ((docker inspect -f '{{.State.Health.Status}}' labcontrol-db 2>$null) -ne 'healthy') {
  Write-Host 'La base de datos no está en ejecución. Inicie LabControl (o: docker compose up -d db).' -ForegroundColor Red; exit 1
}

$dir = Join-Path $raiz 'datos-privados\respaldos'
New-Item -ItemType Directory -Force $dir | Out-Null
$marca = Get-Date -Format 'yyyyMMdd-HHmm'
$nombre = if ($Etiqueta) { "$Base-$Etiqueta-$marca.dump" } else { "$Base-$marca.dump" }
$tmp = "/tmp/$nombre"

# pg_dump dentro del contenedor (misma versión que el servidor) y copia del archivo al equipo.
docker exec labcontrol-db sh -c "pg_dump -Fc -U `"`$POSTGRES_USER`" -d $Base -f $tmp"
if ($LASTEXITCODE -ne 0) { Write-Host 'pg_dump falló.' -ForegroundColor Red; exit 1 }
docker exec labcontrol-db sh -c "pg_restore --list $tmp > /dev/null"
if ($LASTEXITCODE -ne 0) { Write-Host 'El respaldo no es legible.' -ForegroundColor Red; exit 1 }
docker cp "labcontrol-db:$tmp" (Join-Path $dir $nombre) | Out-Null
docker exec labcontrol-db rm -f $tmp | Out-Null

$archivo = Get-Item (Join-Path $dir $nombre)
$hash = (Get-FileHash $archivo.FullName -Algorithm SHA256).Hash.ToLower()
"$hash  $nombre" | Set-Content -Encoding ASCII "$($archivo.FullName).sha256"
Write-Host "Respaldo verificado: $($archivo.FullName) ($([math]::Round($archivo.Length / 1KB)) KB)" -ForegroundColor Green
Write-Host "SHA-256: $hash" -ForegroundColor Gray
