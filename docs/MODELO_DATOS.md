# Modelo de datos

PostgreSQL 17. Claves primarias UUID (auditoría: `bigserial`). Todas las fechas son `timestamptz` generadas por el servidor (`now()`), almacenadas en UTC; la base de datos tiene `timezone = UTC`.

## Diagrama entidad-relación

Diagrama completo y actualizado (21 tablas, versión 1.1.0): [diagramas/modelo-datos.svg](diagramas/modelo-datos.svg). El esquema Mermaid siguiente resume solo las relaciones originales del Avance 1.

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
| `estaciones` | Computadoras/estaciones | `codigo` (identificador lógico) único y en mayúsculas; `codigo_patrimonial` único; `numero_serie`; `numero_caja` (>0, **no** implica ubicación); `categoria` (LABORATORIO / PRACTICAS); `procedencia`; `es_externa`, `es_sintetica`. `pos_x`/`pos_y` quedan solo como referencia histórica: la ubicación vive en `ubicaciones_estaciones` |
| `componentes` | CPU, monitor, teclado, mouse, cables, accesorios | `codigo_patrimonial` único; `numero_serie`, `numero_parte`; `pendiente` + `nota_pendiente`; `clave_importacion` única; `detalles` JSONB opcional |
| `asignaciones_componentes` | Asociación e historial de sustitución | Índice único parcial: un componente con una sola asignación activa (`retirado_en IS NULL`) |
| `capturas_hardware` | Capturas automáticas (inmutables) | Columnas resumidas + `datos` JSONB completo + `huella` SHA-256; `origen` ∈ {SCRIPT, IMPORTACION} |
| `tokens_captura` | Autorizaciones temporales por estación | `token_hash` único; `expira_en`, `usado_en` |
| `sesiones_laboratorio` | Entrada y salida | Índice único parcial: una entrada abierta por usuario |
| `sesiones_uso` | Uso de estaciones | Índice único parcial: **una sesión abierta por estación**; CHECK `fin_en ≥ inicio_en`; `posicion_id` y `responsable_id` fijados por trigger al iniciar; `observaciones`; trigger `lc.proteger_uso` (inicio inmutable) |
| `incidencias` | Fallas reportadas | Estado ABIERTA / EN_PROCESO / RESUELTA; `componente_id` afectado (opcional); `solucion` |
| `mantenimientos` | Reparaciones | FK opcional a incidencia |
| `areas` | Áreas del plano (ESTACIONES, PRACTICAS) | Única por laboratorio + código; `categoria` de equipo admitida |
| `posiciones` | Posiciones físicas del plano | Única por área + código; coordenadas; `activa` |
| `ubicaciones_estaciones` | Historial de ubicaciones de cada computadora | Índices únicos parciales (`hasta IS NULL`): una computadora por posición y una posición por computadora; trigger `lc.validar_ubicacion` |
| `mobiliario` | Sillas, mesas y otros muebles | `codigo_patrimonial` y `clave_importacion` únicos; estado BUENO / DANADO / RETIRADO |
| `importaciones_inventario` | Cada importación confirmada del Excel | SHA-256 del archivo, resumen e informe JSONB; solo administrador |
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
| `20261204041536_agregar_rol_estudiante` … `20261204164604_historial_personal` | Rol ESTUDIANTE, políticas por rol, autorregistro, control de uso, cierre automático e historial (Colaboradora 2) |
| `20261205070000_mapa_dinamico_inventario_real` | Áreas, posiciones, ubicaciones, mobiliario, importaciones, campos del inventario real, triggers del mapa y plano inicial |
| `20261205090000_mantenimiento_cierre_personal` | El personal cierra atenciones abiertas de una incidencia |
| `20261205091000_uso_campos_inmutables` | Trigger `lc.proteger_uso` |
| `20261207220215_registro_estudiante_al_verificar` | La cuenta del estudiante se crea al verificar el código |
| `20261208024847_incidencias_ciclo_completo` | Línea de tiempo (`incidencias_eventos`) y asignación de incidencias |
| `20261209033652_inventario_pendientes_verificacion` | Estados «Pendiente de registrar» y «Pendiente de verificación»; CHECK contra marcadores guardados como código |
| `20261209050000_admin_correo_presentacion` | Cuenta temporal de presentación del administrador |

Se aplican con `npm.cmd run db:migrate` usando el rol `labcontrol_migrator`.

## Seed

`prisma/seed.ts` es idempotente (`upsert`) y **solo crea la estructura física**: el laboratorio `LAB-IS-01`, sus áreas (estaciones y prácticas) y las 24 posiciones del plano (01–20 y P1–P4). **No** crea computadoras, componentes, usuarios, usos, incidencias ni estadísticas: el inventario real se restaura del respaldo o se importa del Excel institucional, y el administrador se registra con `npm run admin:registrar`. Reiniciar el sistema no regenera datos ficticios (comprobado con una instalación limpia el 9/12/2026: 0 equipos, 0 componentes, 0 usuarios, 24 posiciones).

Los datos sintéticos existen solo en la base aislada de pruebas (`npm run db:seed:pruebas`, protegido por `scripts/solo-pruebas.ts`).
