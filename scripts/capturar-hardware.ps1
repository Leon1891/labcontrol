<#
.SYNOPSIS
  LabControl — Captura automática de hardware (solo lectura).

.DESCRIPTION
  Consulta clases CIM de Windows y genera un JSON normalizado con el hardware del
  equipo donde se ejecuta. Opcionalmente lo envía a LabControl usando una
  autorización temporal de un solo uso, limitada a una estación.

  Garantías:
   - Solo lectura: no modifica el registro, BIOS, controladores, servicios ni configuración.
   - No recopila contraseñas, claves de producto, usuarios, direcciones de red ni documentos.
   - No contiene secretos: el token temporal se recibe como parámetro y vence en minutos.
   - Si un dato no está disponible se informa como null y se lista en "noDisponible".

.PARAMETER Servidor
  URL base de LabControl (por ejemplo http://localhost:3000). Requiere -Token.

.PARAMETER Token
  Autorización temporal generada desde la ficha técnica de la estación.

.PARAMETER Salida
  Ruta del archivo JSON a generar. Por defecto, en Documentos\LabControl\capturas
  (así funciona desde cualquier carpeta, incluso C:\Windows\System32).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\capturar-hardware.ps1
  Genera el JSON localmente (para importarlo después desde la ficha técnica).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\capturar-hardware.ps1 -Servidor http://localhost:3000 -Token XXXX
  Genera el JSON y lo envía a LabControl.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -Command "& ([scriptblock]::Create((Invoke-RestMethod http://SERVIDOR:3000/api/capturas/script))) -Servidor http://SERVIDOR:3000 -Token XXXX"
  Descarga el script desde LabControl y lo ejecuta sin copiar archivos ni cambiar de carpeta
  (es el comando que muestra la ficha técnica).
#>
[CmdletBinding()]
param(
  [string]$Servidor,
  [string]$Token,
  [string]$Salida
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$VersionScript = '1.0.0'
$noDisponible = New-Object System.Collections.Generic.List[string]

# Valores de relleno que algunos fabricantes dejan en el firmware.
$Relleno = @('to be filled by o.e.m.', 'default string', 'system serial number', 'system product name',
  'system manufacturer', 'not applicable', 'not specified', 'none', 'n/a', 'na', '0', 'oem', '0000000000', 'unknown', 'base board serial number', 'chassis serial number')

function Limpiar([object]$valor) {
  if ($null -eq $valor) { return $null }
  $t = ([string]$valor).Trim() -replace '\s{2,}', ' '
  if ($t.Length -eq 0 -or $Relleno -contains $t.ToLowerInvariant()) { return $null }
  return $t
}

function Numero([object]$valor) {
  if ($null -eq $valor) { return $null }
  try { $n = [int64]$valor; if ($n -le 0) { return $null }; return $n } catch { return $null }
}

function Consultar([string]$clase, [string]$espacio = 'root/cimv2') {
  try { return @(Get-CimInstance -ClassName $clase -Namespace $espacio -ErrorAction Stop) }
  catch { $noDisponible.Add("$clase (consulta no disponible)"); return @() }
}

function Marcar([string]$campo, [object]$valor) {
  if ($null -eq $valor) { $noDisponible.Add($campo) }
  return $valor
}

Write-Host 'LabControl · Captura de hardware (solo lectura)' -ForegroundColor Cyan

$cs   = Consultar 'Win32_ComputerSystem' | Select-Object -First 1
$csp  = Consultar 'Win32_ComputerSystemProduct' | Select-Object -First 1
$cpus = Consultar 'Win32_Processor'
$ram  = Consultar 'Win32_PhysicalMemory'
$disc = Consultar 'Win32_DiskDrive'
$gpus = Consultar 'Win32_VideoController'
$bb   = Consultar 'Win32_BaseBoard' | Select-Object -First 1
$bios = Consultar 'Win32_BIOS' | Select-Object -First 1
$os   = Consultar 'Win32_OperatingSystem' | Select-Object -First 1
# Tipo de medio (SSD/HDD) desde el espacio de almacenamiento, si existe.
$fisicos = Consultar 'MSFT_PhysicalDisk' 'root/Microsoft/Windows/Storage'

$serieEquipo = $null
if ($bios) { $serieEquipo = Limpiar $bios.SerialNumber }
if (-not $serieEquipo -and $csp) { $serieEquipo = Limpiar $csp.IdentifyingNumber }

$equipo = [ordered]@{
  fabricante  = Marcar 'equipo.fabricante' $(if ($cs) { Limpiar $cs.Manufacturer } else { $null })
  modelo      = Marcar 'equipo.modelo' $(if ($cs) { Limpiar $cs.Model } else { $null })
  nombre      = Marcar 'equipo.nombre' $(if ($cs) { Limpiar $cs.Name } else { $null })
  numeroSerie = Marcar 'equipo.numeroSerie' $serieEquipo
  tipoSistema = $(if ($cs) { Limpiar $cs.SystemType } else { $null })
}

$procesadores = @($cpus | ForEach-Object {
  [ordered]@{
    nombre          = Limpiar $_.Name
    fabricante      = Limpiar $_.Manufacturer
    nucleos         = Numero $_.NumberOfCores
    hilos           = Numero $_.NumberOfLogicalProcessors
    velocidadMaxMHz = Numero $_.MaxClockSpeed
  }
})
if ($procesadores.Count -eq 0) { $noDisponible.Add('procesadores') }

$modulos = @($ram | ForEach-Object {
  [ordered]@{
    capacidadBytes = Numero $_.Capacity
    velocidadMHz   = Numero $_.Speed
    fabricante     = Limpiar $_.Manufacturer
    numeroParte    = Limpiar $_.PartNumber
    ranura         = Limpiar $_.DeviceLocator
  }
})
$totalRam = $null
if ($cs) { $totalRam = Numero $cs.TotalPhysicalMemory }
$memoria = [ordered]@{ totalBytes = Marcar 'memoria.totalBytes' $totalRam; modulos = $modulos }
if ($modulos.Count -eq 0) { $noDisponible.Add('memoria.modulos') }

$discos = @($disc | ForEach-Object {
  $d = $_
  $tipo = $null
  $f = $fisicos | Where-Object { [string]$_.DeviceId -eq [string]$d.Index } | Select-Object -First 1
  if ($f) {
    switch ([int]$f.MediaType) { 3 { $tipo = 'HDD' } 4 { $tipo = 'SSD' } 5 { $tipo = 'SCM' } default { $tipo = $null } }
  }
  if (-not $tipo) { $tipo = Limpiar $d.MediaType }
  [ordered]@{
    modelo      = Limpiar $d.Model
    interfaz    = Limpiar $d.InterfaceType
    tipoMedio   = $tipo
    tamanoBytes = Numero $d.Size
    numeroSerie = Limpiar $d.SerialNumber
  }
})
if ($discos.Count -eq 0) { $noDisponible.Add('discos') }

$graficas = @($gpus | ForEach-Object {
  $res = $null
  if ($_.CurrentHorizontalResolution -and $_.CurrentVerticalResolution) {
    $res = "$($_.CurrentHorizontalResolution)x$($_.CurrentVerticalResolution)"
  }
  [ordered]@{
    nombre             = Limpiar $_.Name
    # AdapterRAM es de 32 bits en WMI: no es confiable por encima de 4 GB.
    memoriaBytes       = Numero $_.AdapterRAM
    versionControlador = Limpiar $_.DriverVersion
    resolucion         = $res
  }
})
if ($graficas.Count -eq 0) { $noDisponible.Add('graficas') }

$placaBase = [ordered]@{
  fabricante  = $(if ($bb) { Limpiar $bb.Manufacturer } else { $null })
  producto    = $(if ($bb) { Limpiar $bb.Product } else { $null })
  numeroSerie = $(if ($bb) { Limpiar $bb.SerialNumber } else { $null })
}
if (-not $placaBase.producto) { $noDisponible.Add('placaBase.producto') }

$fechaBios = $null
if ($bios -and $bios.ReleaseDate) { try { $fechaBios = ([datetime]$bios.ReleaseDate).ToString('yyyy-MM-dd') } catch { } }
$biosInfo = [ordered]@{
  fabricante       = $(if ($bios) { Limpiar $bios.Manufacturer } else { $null })
  version          = $(if ($bios) { Limpiar $bios.SMBIOSBIOSVersion } else { $null })
  fechaLanzamiento = $fechaBios
  numeroSerie      = $(if ($bios) { Limpiar $bios.SerialNumber } else { $null })
}

$so = [ordered]@{
  nombre       = Marcar 'sistemaOperativo.nombre' $(if ($os) { Limpiar $os.Caption } else { $null })
  version      = $(if ($os) { Limpiar $os.Version } else { $null })
  compilacion  = $(if ($os) { Limpiar $os.BuildNumber } else { $null })
  arquitectura = Marcar 'sistemaOperativo.arquitectura' $(if ($os) { Limpiar $os.OSArchitecture } else { $null })
}

$captura = [ordered]@{
  formato          = 'labcontrol-hardware'
  version          = '1.0'
  versionScript    = $VersionScript
  capturadoEn      = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
  equipo           = $equipo
  procesadores     = $procesadores
  memoria          = $memoria
  discos           = $discos
  graficas         = $graficas
  placaBase        = $placaBase
  bios             = $biosInfo
  sistemaOperativo = $so
  noDisponible     = @($noDisponible)
}

$json = $captura | ConvertTo-Json -Depth 6

if (-not $Salida) {
  $nombreArchivo = 'captura-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.captura.json'
  $carpeta = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'LabControl\capturas'
  New-Item -ItemType Directory -Force -Path $carpeta | Out-Null
  $Salida = Join-Path $carpeta $nombreArchivo
}
$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($Salida, $json, $utf8)

Write-Host ''
Write-Host ('Equipo        : {0} {1}' -f $equipo.fabricante, $equipo.modelo)
if ($procesadores.Count -gt 0) {
  Write-Host ('Procesador    : {0} ({1} núcleos / {2} hilos)' -f $procesadores[0].nombre, $procesadores[0].nucleos, $procesadores[0].hilos)
}
if ($totalRam) { Write-Host ('Memoria RAM   : {0:N1} GB en {1} módulo(s)' -f ($totalRam / 1GB), $modulos.Count) }
Write-Host ('Discos        : {0}' -f $discos.Count)
Write-Host ('Sistema       : {0} ({1})' -f $so.nombre, $so.arquitectura)
Write-Host ('No disponible : {0}' -f $(if ($noDisponible.Count) { $noDisponible -join ', ' } else { 'ninguno' }))
Write-Host ('JSON generado : {0}' -f $Salida) -ForegroundColor Green

if ($Servidor) {
  if (-not $Token) { throw 'Para enviar la captura se requiere -Token (autorización temporal de la estación).' }
  $uri = ($Servidor.TrimEnd('/')) + '/api/capturas'
  Write-Host "Enviando a $uri ..."
  try {
    $resp = Invoke-RestMethod -Method Post -Uri $uri -Headers @{ Authorization = "Bearer $Token" } `
      -ContentType 'application/json; charset=utf-8' -Body ([System.Text.Encoding]::UTF8.GetBytes($json)) -TimeoutSec 30
    Write-Host ('Captura registrada para la estación {0} (id {1}).' -f $resp.estacion, $resp.id) -ForegroundColor Green
    if ($resp.cambioDetectado) { Write-Host 'Se detectaron cambios respecto a la captura anterior.' -ForegroundColor Yellow }
  } catch {
    $detalle = $_.Exception.Message
    if ($_.ErrorDetails -and $_.ErrorDetails.Message) { $detalle = $_.ErrorDetails.Message }
    elseif ($_.Exception -is [System.Net.WebException] -and $_.Exception.Response) {
      try {
        $lector = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $detalle = $lector.ReadToEnd()
      } catch { }
    }
    Write-Host "No se pudo registrar la captura: $detalle" -ForegroundColor Red
    exit 1
  }
}
