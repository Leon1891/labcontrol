<#
.SYNOPSIS
  Inicia LabControl UNAH en esta computadora (acceso directo «LabControl UNAH»).

.DESCRIPTION
  1. Verifica Node.js y Docker Desktop.
  2. Inicia solo los contenedores del proyecto (labcontrol-db y labcontrol-mail).
  3. Aplica migraciones pendientes (no borra datos) y la estructura base del laboratorio.
  4. Compila la versión de producción solo si el código cambió desde la última compilación.
  5. Si no existe un administrador, ofrece registrarlo con su correo institucional real.
  6. Inicia el servidor en segundo plano, comprueba que responda y abre el navegador.
  No abre puertos hacia Internet ni modifica la configuración del sistema.
  Para apagarlo use el acceso directo «Detener LabControl» (scripts\detener-labcontrol.ps1).
#>
param([switch]$SinNavegador)

$ErrorActionPreference = 'Continue'   # los errores se manejan explícitamente (Falla)
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
try { $Host.UI.RawUI.WindowTitle = 'LabControl UNAH - inicio' } catch { }

$PUERTO = 3000
$estadoDir = Join-Path $raiz '.labcontrol'
$pidArchivo = Join-Path $estadoDir 'servidor.pid'
$logServidor = Join-Path $estadoDir 'servidor.log'
$logErrores = Join-Path $estadoDir 'servidor-errores.log'
$logPreparacion = Join-Path $estadoDir 'preparacion.log'
New-Item -ItemType Directory -Force $estadoDir | Out-Null

function Paso([string]$t) { Write-Host "`n> $t" -ForegroundColor Cyan }
function Ok([string]$t) { Write-Host "  $t" -ForegroundColor Green }
function Nota([string]$t) { Write-Host "  $t" -ForegroundColor Gray }
function Falla([string]$t, [string]$ayuda = '') {
  Write-Host "`nNo se pudo iniciar LabControl." -ForegroundColor Red
  Write-Host "  $t" -ForegroundColor Red
  if ($ayuda) { Write-Host "  $ayuda" -ForegroundColor Yellow }
  Write-Host "  Registro detallado: $estadoDir" -ForegroundColor Gray
  Read-Host "`nPulse Enter para cerrar"
  exit 1
}
function Responde {
  # Solo cuenta como «en ejecución» si quien responde es LabControl con su base de datos
  # ({"servicio":"labcontrol","estado":"ok"}); otro programa en el mismo puerto no se confunde con él.
  try {
    $r = Invoke-WebRequest "http://127.0.0.1:$PUERTO/api/salud" -UseBasicParsing -TimeoutSec 4
    return ($r.StatusCode -eq 200 -and $r.Content -match '"servicio"\s*:\s*"labcontrol"')
  } catch { return $false }
}
function Ejecutar([string]$titulo, [scriptblock]$accion) {
  # Ejecuta un comando de preparación guardando su salida en el registro; si falla, muestra el final.
  "==== $(Get-Date -Format s) $titulo" | Add-Content $logPreparacion -Encoding UTF8
  $salida = & $accion 2>&1 | ForEach-Object { "$_" }
  $codigo = $LASTEXITCODE
  $salida | Add-Content $logPreparacion -Encoding UTF8
  if ($codigo -ne 0) {
    Write-Host ($salida | Select-Object -Last 15 | Out-String) -ForegroundColor DarkGray
    Falla "Falló: $titulo." 'Revise el mensaje anterior o el archivo preparacion.log.'
  }
}
function PreguntarSiNo([string]$texto, [int]$segundos) {
  # Pregunta con tiempo límite: sin respuesta, continúa con «No» para no detener el inicio.
  Write-Host -NoNewline "$texto (S/N, $segundos s): " -ForegroundColor White
  $fin = (Get-Date).AddSeconds($segundos)
  while ((Get-Date) -lt $fin) {
    try {
      if ($Host.UI.RawUI.KeyAvailable) {
        $k = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')
        Start-Sleep -Milliseconds 300
        $Host.UI.RawUI.FlushInputBuffer()   # descarta un Enter posterior para no contestar la siguiente pregunta
        if ("$($k.Character)" -match '^[sSnN]$') { Write-Host $k.Character; return ("$($k.Character)" -match '^[sS]$') }
      }
    } catch { Write-Host ''; return $false }
    Start-Sleep -Milliseconds 200
  }
  Write-Host 'sin respuesta (se omite)'
  return $false
}
function AbrirNavegador {
  if ($SinNavegador) { return }
  Start-Process "http://localhost:$PUERTO"
}
function IpRedLocal {
  # IPv4 privada de la interfaz con puerta de enlace (Wi-Fi o Ethernet), sin adaptadores virtuales.
  try {
    $cfg = Get-NetIPConfiguration -ErrorAction Stop |
      Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' -and $_.InterfaceAlias -notmatch 'vEthernet|WSL|Docker|VirtualBox|VMware|Loopback' } |
      Select-Object -First 1
    $ip = $cfg.IPv4Address | Select-Object -First 1 -ExpandProperty IPAddress
    if ($ip -match '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)') { return $ip }
  } catch { }
  return $null
}

# --- Instancia única -------------------------------------------------------------------------
$creado = $false
$mutex = New-Object System.Threading.Mutex($true, 'Local\LabControlUNAH-Inicio', [ref]$creado)
if (-not $creado) {
  Write-Host 'LabControl ya se está iniciando en otra ventana. Espere unos segundos.' -ForegroundColor Yellow
  Start-Sleep 5
  exit 0
}

Write-Host 'LabControl UNAH - Sistema de Gestión del Laboratorio' -ForegroundColor White
Write-Host 'Departamento de Ingeniería en Sistemas' -ForegroundColor Gray

# --- ¿Ya está en ejecución? --------------------------------------------------------------------
if (Responde) {
  Paso 'LabControl ya está en ejecución.'
  AbrirNavegador
  Start-Sleep 3
  exit 0
}
$ocupante = Get-NetTCPConnection -LocalPort $PUERTO -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($ocupante) {
  $proc = Get-Process -Id $ocupante.OwningProcess -ErrorAction SilentlyContinue
  $cmd = (Get-CimInstance Win32_Process -Filter "ProcessId=$($ocupante.OwningProcess)" -ErrorAction SilentlyContinue).CommandLine
  if ($cmd -and $cmd -like "*$raiz*") {
    Paso 'Hay un servidor de LabControl anterior que no responde; se reinicia.'
    & taskkill.exe /PID $ocupante.OwningProcess /T /F *> $null
    Start-Sleep 2
  } else {
    Falla "El puerto $PUERTO está ocupado por otro programa ($($proc.ProcessName), PID $($ocupante.OwningProcess))." 'Cierre ese programa e intente de nuevo.'
  }
}

# --- Dependencias del sistema ------------------------------------------------------------------
Paso 'Comprobando requisitos...'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Falla 'Node.js no está instalado.' 'Instale Node.js 20 o superior (LTS) desde nodejs.org y vuelva a intentarlo.' }
$versionNode = [int]((((& node -v) 2>$null) -replace '^v(\d+).*$', '$1'))
if ($versionNode -lt 20) { Falla "Node.js $versionNode es muy antiguo." 'Instale Node.js 20 o superior (LTS).' }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Falla 'Docker Desktop no está instalado.' 'Instale Docker Desktop y vuelva a intentarlo.' }
Ok "Node.js $versionNode y Docker disponibles."

if (-not (Test-Path (Join-Path $raiz '.env'))) {
  Paso 'Creando configuración local (.env) con secretos aleatorios...'
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'configurar-entorno.ps1')
  if ($LASTEXITCODE -ne 0) { Falla 'No se pudo crear el archivo .env.' }
}

# --- Docker y base de datos --------------------------------------------------------------------
Paso 'Iniciando la base de datos...'
docker info *> $null
if ($LASTEXITCODE -ne 0) {
  $dd = Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\Docker Desktop.exe'
  if (-not (Test-Path $dd)) { $dd = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe' }
  if (Test-Path $dd) { Start-Process $dd; Nota 'Abriendo Docker Desktop (puede tardar hasta dos minutos)...' }
  for ($i = 0; $i -lt 90; $i++) { Start-Sleep 2; docker info *> $null; if ($LASTEXITCODE -eq 0) { break } }
  if ($LASTEXITCODE -ne 0) { Falla 'Docker Desktop no está en ejecución.' 'Abra Docker Desktop, espere a que diga «Engine running» y use de nuevo el acceso directo.' }
}
Ejecutar 'docker compose up' { docker compose up -d db mail }
$salud = ''
for ($i = 0; $i -lt 45; $i++) {
  $salud = (docker inspect -f '{{.State.Health.Status}}' labcontrol-db 2>$null)
  if ($salud -eq 'healthy') { break }
  Start-Sleep 2
}
if ($salud -ne 'healthy') { Falla 'La base de datos no respondió a tiempo.' 'Revise Docker Desktop (contenedor labcontrol-db).' }
Ok 'Base de datos y buzón local de códigos listos.'

# --- Aplicación ------------------------------------------------------------------------------
if (-not (Test-Path (Join-Path $raiz 'node_modules\.bin\next.cmd'))) {
  Paso 'Instalando dependencias (solo la primera vez, requiere Internet)...'
  Ejecutar 'npm ci' { npm.cmd ci --no-audit --no-fund }
}
Paso 'Verificando la estructura de la base de datos...'
Ejecutar 'prisma migrate deploy' { npx.cmd prisma migrate deploy }
Ejecutar 'estructura del laboratorio (seed)' { npx.cmd prisma db seed }
Ok 'Estructura al día (sin modificar el inventario).'

function NecesitaCompilar {
  $id = Join-Path $raiz '.next\BUILD_ID'
  if (-not (Test-Path $id)) { return $true }
  $compilado = (Get-Item $id).LastWriteTimeUtc
  $fuentes = @(Get-ChildItem -Recurse -File (Join-Path $raiz 'src'), (Join-Path $raiz 'public') -ErrorAction SilentlyContinue)
  $fuentes += @(Get-Item (Join-Path $raiz 'package-lock.json'), (Join-Path $raiz 'next.config.ts'), (Join-Path $raiz 'prisma\schema.prisma') -ErrorAction SilentlyContinue)
  return [bool]($fuentes | Where-Object { $_.LastWriteTimeUtc -gt $compilado } | Select-Object -First 1)
}
if (NecesitaCompilar) {
  Paso 'Compilando la versión de producción (uno o dos minutos)...'
  Ejecutar 'next build' { npm.cmd run build }
  Ok 'Compilación lista.'
}

# --- Administrador -----------------------------------------------------------------------------
& npx.cmd tsx scripts/registrar-administrador.ts --estado *> $null
if ($LASTEXITCODE -eq 3) {
  Paso 'Aún no hay un administrador registrado.'
  Nota 'El administrador entra con su correo institucional docente; el código de acceso llega'
  Nota 'al buzón local http://localhost:8025 (no se envían correos a Internet).'
  if (PreguntarSiNo '  ¿Registrarlo ahora?' 60) {
    for ($intento = 1; $intento -le 3; $intento++) {
      & npx.cmd tsx scripts/registrar-administrador.ts
      if ($LASTEXITCODE -eq 0) { break }
      Write-Host '  Intente de nuevo.' -ForegroundColor Yellow
    }
  } else {
    Nota 'Puede registrarlo después con: npm run admin:registrar (en la carpeta del proyecto).'
  }
}

# --- Servidor ----------------------------------------------------------------------------------
$ip = IpRedLocal
$env:APP_URL = if ($ip) { "http://${ip}:$PUERTO" } else { "http://localhost:$PUERTO" }
$env:COOKIE_SEGURA = 'false'   # Servicio local por HTTP (ver .env.example)
$env:NODE_ENV = 'production'

Paso 'Iniciando el servidor...'
$next = Join-Path $raiz 'node_modules\next\dist\bin\next'
$servidor = Start-Process -FilePath 'node' -ArgumentList "`"$next`" start -p $PUERTO" -WorkingDirectory $raiz `
  -WindowStyle Hidden -RedirectStandardOutput $logServidor -RedirectStandardError $logErrores -PassThru
Set-Content -Path $pidArchivo -Value $servidor.Id -Encoding ASCII

$listo = $false
for ($i = 0; $i -lt 60; $i++) {
  Start-Sleep 1
  if ($servidor.HasExited) { break }
  if (Responde) { $listo = $true; break }
}
if (-not $listo) {
  Write-Host ((Get-Content $logErrores -Tail 15 -ErrorAction SilentlyContinue) | Out-String) -ForegroundColor DarkGray
  if (-not $servidor.HasExited) { & taskkill.exe /PID $servidor.Id /T /F *> $null }
  Remove-Item $pidArchivo -ErrorAction SilentlyContinue
  Falla 'El servidor no respondió.' 'Revise servidor-errores.log.'
}

AbrirNavegador
Write-Host "`nLabControl está en ejecución." -ForegroundColor Green
Write-Host "  En esta computadora:   http://localhost:$PUERTO" -ForegroundColor White
if ($ip) { Write-Host "  En la red local (QR):  http://${ip}:$PUERTO" -ForegroundColor White }
else { Nota 'Sin red local detectada: el acceso por QR desde teléfonos no estará disponible.' }
Write-Host "  Códigos de acceso:     http://localhost:8025" -ForegroundColor White
Nota 'El servidor sigue funcionando aunque cierre esta ventana.'
Nota 'Para apagarlo use el acceso directo «Detener LabControl».'
Start-Sleep 20
