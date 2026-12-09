#!/usr/bin/env bash
# Genera un .env efímero con secretos aleatorios (Linux/macOS/CI).
# Equivalente a scripts/configurar-entorno.ps1. No sobrescribe un .env existente.
# En CI las pruebas usan una base AISLADA (labcontrol_pruebas) con datos sintéticos.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -f .env ]; then echo ".env ya existe; no se modifica."; exit 0; fi
secreto() { openssl rand -base64 "${1:-32}" | tr '+/' 'AB' | tr -d '=\n'; }
SUPER=$(secreto); MIG=$(secreto); APP=$(secreto)
sed -e "s|^POSTGRES_SUPERUSER_PASSWORD=.*|POSTGRES_SUPERUSER_PASSWORD=$SUPER|" \
    -e "s|^LC_MIGRATOR_PASSWORD=.*|LC_MIGRATOR_PASSWORD=$MIG|" \
    -e "s|^LC_APP_PASSWORD=.*|LC_APP_PASSWORD=$APP|" \
    -e "s|^MIGRATION_DATABASE_URL=.*|MIGRATION_DATABASE_URL=postgresql://labcontrol_migrator:$MIG@127.0.0.1:5433/labcontrol_pruebas|" \
    -e "s|^DATABASE_URL=.*|DATABASE_URL=postgresql://labcontrol_app:$APP@127.0.0.1:5433/labcontrol_pruebas|" \
    -e "s|^JWT_SECRET=.*|JWT_SECRET=$(secreto 48)|" \
    -e "s|^OTP_HMAC_SECRET=.*|OTP_HMAC_SECRET=$(secreto 48)|" \
    .env.example | sed '1s/^\xEF\xBB\xBF//' > .env
echo "Archivo .env creado con secretos aleatorios."
