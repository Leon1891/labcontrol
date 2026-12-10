# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versiones según [SemVer](https://semver.org/lang/es/). Fechas según el historial de Git.

## [Sin publicar]

_Agregue aquí sus cambios en cada Pull Request._

## [1.1.0] — 2026-12-09 — Continuidad académica

### Agregado
- **Manual de Continuidad, Instalación, Administración y Desarrollo** (`docs/MANUAL_CONTINUIDAD.md`, 20 capítulos).
- Guía de lectura `docs/LEER_PRIMERO.md`, `ROADMAP.md` y este `CHANGELOG.md`.
- Diagrama de flujos `docs/diagramas/flujos-operaciones.svg`: completar un código pendiente, usar una computadora, reubicar e incidencias.
- Guía de demostración en 17 pasos (`docs/DEFENSA.md`).

### Cambiado
- Los diagramas de arquitectura y del modelo de datos reflejan el esquema real (21 tablas, 17 migraciones).
- README, `ARQUITECTURA.md` (mapa por posiciones físicas), `MODELO_DATOS.md` (seed solo de estructura) y `PENDIENTES.md` actualizados.
- Versión del paquete: 0.1.0 → 1.1.0.

### Corregido
- El lanzador (`iniciar-labcontrol.ps1`, `iniciar-demostracion.ps1`) reconocía como LabControl cualquier servidor del puerto 3000 que respondiera HTTP 200 en `/api/salud`. Ahora exige `"servicio":"labcontrol"` y, si el puerto lo ocupa otro programa, lo indica sin detenerlo.
- El escenario 19 de `test:escenarios` no se podía repetir porque dependía de un monitor pendiente que la ejecución anterior ya había completado. Ahora se autorrepara y restaura el estado.

### Eliminado
- `docs/diagramas/flujos.svg` (30/11), sustituido por `flujos-operaciones.svg`.

### Verificado
- Instalación desde cero con una copia limpia del repositorio y una base aislada: `npm ci`, migraciones, seed, typecheck, lint, pruebas, build y servidor. El seed no crea datos ficticios.
- Pruebas: typecheck y lint sin errores; unitarias 147/147; RLS 89/89; concurrencia 12/12; escenarios 19/19 + 1 manual; flujo HTTP 39/39; build correcto; datos reales 14/14 controles en 0.
- Respaldo del día restaurado en una base aparte: 23 equipos, 188 componentes, 21 sillas, 1 usuario, 17 migraciones.

## [1.0.1] — 2026-12-08

### Agregado
- Asignar a un equipo una captura de hardware importada (PR #42 y #43).

## [1.0.0] — 2026-12-08 — Entrega final

### Agregado
- Importación idempotente del inventario institucional: 23 equipos (19 de laboratorio y 4 de prácticas), 188 componentes y 21 sillas.
- Integración de 19 monitores de `Monitores.xlsx` por equipo.
- Estados «Pendiente de registrar» y «Pendiente de verificación», panel de seguimiento, edición y auditoría.
- Mapa por posiciones físicas, editor de distribución con concurrencia y área de prácticas separada.
- Estado operativo del equipo (OPERATIVA, FALLA, MANTENIMIENTO, BAJA).
- Lanzador, detención y demostración con accesos directos de Windows; acceso por red local y QR.
- Scripts de respaldo y restauración verificados.
- Integración de las ramas de las colaboradoras, conservando su autoría:
  - Lizzy Cáceres: roles por dominio, permisos por rol, QR, control de uso, historial y reportes (PR #34 y #39).
  - Dinora: edición y filtros de componentes y ciclo completo de incidencias (PR #35, #37 y #40).

### Eliminado
- Todos los datos de demostración (`DEMO-`) de la base real. El seed solo crea la estructura del laboratorio.

## Avance 1 — 2026-11-30

### Agregado
- Proyecto Next.js 16 con TypeScript estricto, PostgreSQL con RLS, acceso OTP + JWT, módulos 1 (registro) y 2 (captura de hardware), mapa inicial, uso de estaciones, historial y administración (PR #1).

[Sin publicar]: https://github.com/Leon1891/labcontrol/compare/v1.1.0...develop
[1.1.0]: https://github.com/Leon1891/labcontrol/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/Leon1891/labcontrol/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/Leon1891/labcontrol/releases/tag/v1.0.0
