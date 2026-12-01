<#
.SYNOPSIS
  Genera el archivo .env local de LabControl con secretos aleatorios.
.DESCRIPTION
  Copia .env.example a .env reemplazando cada valor "cambiar" por un secreto
  aleatorio criptográficamente seguro. No sobrescribe un .env existente.
#>
[CmdletBinding()]
param([switch]$Forzar)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$destino = Join-Path $raiz '.env'
if ((Test-Path $destino) -and -not $Forzar) {
  Write-Host ".env ya existe. Use -Forzar para regenerarlo (se perderán los secretos actuales)."
  exit 0
}

function New-Secreto([int]$bytes = 32) {
  $b = New-Object byte[] $bytes
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  # Alfabeto seguro para URLs de conexión
  return ([Convert]::ToBase64String($b)).Replace('+','A').Replace('/','B').Replace('=','')
}

$super = New-Secreto; $mig = New-Secreto; $app = New-Secreto
$lineas = Get-Content (Join-Path $raiz '.env.example') -Encoding UTF8 | ForEach-Object {
  switch -Regex ($_) {
    '^POSTGRES_SUPERUSER_PASSWORD=' { "POSTGRES_SUPERUSER_PASSWORD=$super"; break }
    '^LC_MIGRATOR_PASSWORD='        { "LC_MIGRATOR_PASSWORD=$mig"; break }
    '^LC_APP_PASSWORD='             { "LC_APP_PASSWORD=$app"; break }
    '^MIGRATION_DATABASE_URL='      { "MIGRATION_DATABASE_URL=postgresql://labcontrol_migrator:$mig@127.0.0.1:5433/labcontrol"; break }
    '^DATABASE_URL='                { "DATABASE_URL=postgresql://labcontrol_app:$app@127.0.0.1:5433/labcontrol"; break }
    '^JWT_SECRET='                  { "JWT_SECRET=$(New-Secreto 48)"; break }
    '^OTP_HMAC_SECRET='             { "OTP_HMAC_SECRET=$(New-Secreto 48)"; break }
    default { $_ }
  }
}
$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllLines($destino, $lineas, $utf8)
Write-Host "Archivo .env creado con secretos aleatorios."
