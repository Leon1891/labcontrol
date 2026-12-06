# Modelo de datos

PostgreSQL 17. Claves primarias UUID (auditoría: `bigserial`). Todas las fechas son `timestamptz` generadas por el servidor (`now()`), almacenadas en UTC; la base de datos tiene `timezone = UTC`.

## Diagrama entidad-relación

```mermaid
erDiagram
  usuarios ||--o{ sesiones_auth : inicia
  usuarios ||--o{ codigos_otp : recibe
  usuarios ||--o{ sesiones_laboratorio : registra
  usuarios ||--o{ sesiones_uso : utiliza
  usuarios ||--o{ incidencias : reporta
  usuarios ||--o{ mantenimientos : realiza
  usuarios ||--o{ tokens_captura : genera
  usuarios ||--o{ auditoria : origina
  laboratorios ||--o{ estaciones : contiene
  estaciones ||--o{ asignaciones_componentes : tiene
  componentes ||--o{ asignaciones_componentes : "se asigna"
  estaciones ||--o{ capturas_hardware : registra
  estaciones ||--o{ tokens_captura : autoriza
  estaciones ||--o{ sesiones_uso : ocupa
  sesiones_laboratorio ||--o{ sesiones_uso : agrupa
  estaciones ||--o{ incidencias : presenta
  estaciones ||--o{ mantenimientos : recibe
  incidencias ||--o{ mantenimientos : resuelve
```

## Tablas

| Tabla | Propósito | Claves e integridad destacadas |
| --- | --- | --- |
| `usuarios` | Personal autorizado y estudiantes | `correo` único; `rol` ∈ {ADMINISTRADOR, INGENIERO, ESTUDIANTE}; CHECK `usuarios_correo_segun_rol`: minúsculas, sin espacios y dominio exacto según el rol (`@unah.edu.hn` para ADMINISTRADOR e INGENIERO, `@unah.hn` para ESTUDIANTE; sin subdominios); `activo`, `revocado_en` |
| `sesiones_auth` | Sesiones revocables que respaldan el JWT | FK usuario; `expira_en`, `revocada_en` |
| `codigos_otp` | OTP como HMAC-SHA256 | FK usuario; CHECK `intentos` 0–5; `expira_en`, `usado_en` |
| `laboratorios` | Laboratorios | `codigo` único |
| `estaciones` | Computadoras/estaciones | `codigo` (identificador lógico) único y en mayúsculas; `codigo_patrimonial` único; `numero_serie`; `numero_caja` (>0, **no** implica ubicación); `pos_x`, `pos_y`; `es_externa`, `es_sintetica` |
| `componentes` | CPU, monitor, teclado, mouse, cables, accesorios | `codigo_patrimonial` único; `detalles` JSONB opcional |
| `asignaciones_componentes` | Asociación e historial de sustitución | Índice único parcial: un componente con una sola asignación activa (`retirado_en IS NULL`) |
| `capturas_hardware` | Capturas automáticas (inmutables) | Columnas resumidas + `datos` JSONB completo + `huella` SHA-256; `origen` ∈ {SCRIPT, IMPORTACION} |
| `tokens_captura` | Autorizaciones temporales por estación | `token_hash` único; `expira_en`, `usado_en` |
| `sesiones_laboratorio` | Entrada y salida | Índice único parcial: una entrada abierta por usuario |
| `sesiones_uso` | Uso de estaciones | Índice único parcial: **una sesión abierta por estación** (impide ocupación simultánea); CHECK `fin_en ≥ inicio_en` |
| `incidencias` | Fallas reportadas | Estado ABIERTA / EN_PROCESO / RESUELTA |
| `mantenimientos` | Reparaciones | FK opcional a incidencia |
| `auditoria` | Registro inmutable | La aplicación solo tiene `SELECT` e `INSERT` (sin `UPDATE`/`DELETE`) |

## JSONB

Solo para información técnica complementaria: `capturas_hardware.datos` (captura completa) y `componentes.detalles`. Los datos de negocio usan columnas relacionales.

## Migraciones

| Migración | Contenido |
| --- | --- |
| `20261201014639_inicial` | Tablas, enums, claves, índices |
| `20261201014706_seguridad_rls` | CHECK, índices parciales, esquema `lc`, permisos y políticas RLS |
| `20261201015528_permisos_funcion_rls` | Permiso de esquema para la función de rol |
| `20261201025855_capturas_lectura_sistema` | Lectura de capturas en contexto sistema (detección de cambios) |

Se aplican con `npm.cmd run db:migrate` usando el rol `labcontrol_migrator`.

## Seed

`prisma/seed.ts` es idempotente (`upsert`): se ejecutó dos veces y los conteos no cambiaron. Crea el administrador inicial (desde `.env`), un ingeniero de demostración, el laboratorio, 19 estaciones sintéticas (EST-21 a EST-39), 95 componentes con prefijo `DEMO-` y el equipo externo de pruebas `EXT-PRUEBA-01`. **No** importa el inventario real ni inventa códigos institucionales.
