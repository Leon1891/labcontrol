<#
.SYNOPSIS
  Detiene LabControl UNAH (acceso directo «Detener LabControl»).

.DESCRIPTION
  Detiene solo los procesos y contenedores de este proyecto:
   - el servidor del sistema (puerto 3000) y el de la demostración (puerto 3100), por el PID
     guardado en .labcontrol\ o por el puerto si su línea de comandos es de esta carpeta;
   - los contenedores labcontrol-db y labcontrol-mail (docker compose stop).
  Los datos se conservan en el volumen labcontrol_pgdata; no se elimina nada.
  -MantenerBaseDeDatos deja la base de datos encendida (útil para respaldos).
#>
param([switch]$MantenerBaseDeDatos, [switch]$SinPausa)

$ErrorActionPreference = 'Continue'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
try { $Host.UI.RawUI.WindowTitle = 'LabControl UNAH - detener' } catch { }
$PUERTOS = 3000, 3100   # sistema real y entorno de demostración
$pidArchivos = (Join-Path $raiz '.labcontrol\servidor.pid'), (Join-Path $raiz '.labcontrol\demostracion.pid')

function EsDeLabControl([int]$id) {
  $p = Get-CimInstance Win32_Process -Filter "ProcessId=$id" -ErrorAction SilentlyContinue
  return ($p -and $p.Name -eq 'node.exe' -and $p.CommandLine -like "*$raiz*")
}

Write-Host 'Deteniendo LabControl UNAH...' -ForegroundColor Cyan
$detenidos = @()

foreach ($pidArchivo in $pidArchivos) {
  if (Test-Path $pidArchivo) {
    $id = [int](Get-Content $pidArchivo -ErrorAction SilentlyContinue | Select-Object -First 1)
    if ($id -and (EsDeLabControl $id)) { & taskkill.exe /PID $id /T /F *> $null; $detenidos += $id }
    Remove-Item $pidArchivo -ErrorAction SilentlyContinue
  }
}
foreach ($c in @(Get-NetTCPConnection -LocalPort $PUERTOS -State Listen -ErrorAction SilentlyContinue)) {
  $id = [int]$c.OwningProcess
  if ($detenidos -notcontains $id -and (EsDeLabControl $id)) { & taskkill.exe /PID $id /T /F *> $null; $detenidos += $id }
}
if ($detenidos.Count -gt 0) { Write-Host "  Servidor(es) detenido(s) (PID $($detenidos -join ', '))." -ForegroundColor Green }
else { Write-Host '  El servidor de LabControl no estaba en ejecución.' -ForegroundColor Gray }

$otro = Get-NetTCPConnection -LocalPort $PUERTOS -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($otro) { Write-Host "  Aviso: el puerto $($otro.LocalPort) lo usa otro programa (PID $($otro.OwningProcess)); no se tocó." -ForegroundColor Yellow }

if (-not $MantenerBaseDeDatos) {
  if (Get-Command docker -ErrorAction SilentlyContinue) {
    docker info *> $null
    if ($LASTEXITCODE -eq 0) {
      docker compose stop db mail *> $null
      if ($LASTEXITCODE -eq 0) { Write-Host '  Base de datos y buzón local detenidos (los datos se conservan).' -ForegroundColor Green }
      else { Write-Host '  No se pudieron detener los contenedores; revise Docker Desktop.' -ForegroundColor Yellow }
    } else {
      Write-Host '  Docker Desktop no está en ejecución; no hay contenedores que detener.' -ForegroundColor Gray
    }
  }
}

Write-Host 'LabControl se detuvo.' -ForegroundColor White
if (-not $SinPausa) { Start-Sleep 4 }
