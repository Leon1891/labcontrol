<#
.SYNOPSIS
  Crea en el escritorio los accesos directos «LabControl UNAH», «Detener LabControl» y
  «LabControl - Demostración (datos de prueba)».

.DESCRIPTION
  Los iconos se generan a partir del logotipo de la carrera (src\app\icon.png) en
  scripts\iconos\ si no existen. No requiere permisos de administrador.
#>
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$iconos = Join-Path $PSScriptRoot 'iconos'
New-Item -ItemType Directory -Force $iconos | Out-Null
Add-Type -AssemblyName System.Drawing

function GuardarIco([System.Drawing.Bitmap]$base, [string]$destino) {
  # ICO con imágenes PNG embebidas (16, 32, 48 y 256 px), compatible con Windows 10/11.
  $tam = 16, 32, 48, 256
  $pngs = foreach ($t in $tam) {
    $bmp = New-Object System.Drawing.Bitmap($t, $t)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'AntiAlias'; $g.PixelOffsetMode = 'HighQuality'
    $g.DrawImage($base, 0, 0, $t, $t); $g.Dispose()
    $ms = New-Object System.IO.MemoryStream; $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
    , $ms.ToArray()
  }
  $fs = [System.IO.File]::Create($destino); $w = New-Object System.IO.BinaryWriter($fs)
  $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$tam.Count)
  $desplazamiento = 6 + 16 * $tam.Count
  for ($i = 0; $i -lt $tam.Count; $i++) {
    $t = $tam[$i]; $lado = if ($t -ge 256) { 0 } else { $t }
    $w.Write([byte]$lado); $w.Write([byte]$lado); $w.Write([byte]0); $w.Write([byte]0)
    $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$pngs[$i].Length); $w.Write([uint32]$desplazamiento)
    $desplazamiento += $pngs[$i].Length
  }
  foreach ($p in $pngs) { $w.Write($p) }
  $w.Close(); $fs.Close()
}

$icoIniciar = Join-Path $iconos 'labcontrol.ico'
$icoDetener = Join-Path $iconos 'detener-labcontrol.ico'
if (-not (Test-Path $icoIniciar) -or -not (Test-Path $icoDetener)) {
  $logo = [System.Drawing.Image]::FromFile((Join-Path $raiz 'src\app\icon.png'))
  $lienzo = New-Object System.Drawing.Bitmap(256, 256)
  $g = [System.Drawing.Graphics]::FromImage($lienzo)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'AntiAlias'
  $g.DrawImage($logo, 0, 0, 256, 256); $g.Dispose()
  GuardarIco $lienzo $icoIniciar

  # Variante «detener»: el mismo logotipo con un distintivo rojo con un cuadrado blanco.
  $g = [System.Drawing.Graphics]::FromImage($lienzo)
  $g.SmoothingMode = 'AntiAlias'
  $g.FillEllipse((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 255))), 132, 132, 124, 124)
  $g.FillEllipse((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(200, 30, 45))), 140, 140, 108, 108)
  $g.FillRectangle([System.Drawing.Brushes]::White, 172, 172, 44, 44)
  $g.Dispose()
  GuardarIco $lienzo $icoDetener
  $lienzo.Dispose(); $logo.Dispose()
}

$escritorio = [Environment]::GetFolderPath('Desktop')
$ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$shell = New-Object -ComObject WScript.Shell

function CrearAcceso([string]$nombre, [string]$script, [string]$icono, [string]$descripcion, [int]$ventana) {
  $lnk = $shell.CreateShortcut((Join-Path $escritorio "$nombre.lnk"))
  $lnk.TargetPath = $ps
  $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $PSScriptRoot $script)`""
  $lnk.WorkingDirectory = $raiz
  $lnk.IconLocation = "$icono,0"
  $lnk.Description = $descripcion
  $lnk.WindowStyle = $ventana
  $lnk.Save()
  Write-Host "Acceso directo creado: $(Join-Path $escritorio "$nombre.lnk")"
}

CrearAcceso 'LabControl UNAH' 'iniciar-labcontrol.ps1' $icoIniciar 'Inicia LabControl UNAH y abre el sistema en el navegador' 1
CrearAcceso 'Detener LabControl' 'detener-labcontrol.ps1' $icoDetener 'Detiene el servidor, la demostración y la base de datos de LabControl' 7
CrearAcceso 'LabControl - Demostración (datos de prueba)' 'iniciar-demostracion.ps1' $icoIniciar 'Abre el entorno de demostración con datos sintéticos; no modifica el inventario real' 1
