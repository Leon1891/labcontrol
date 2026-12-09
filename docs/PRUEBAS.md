# Pruebas ejecutadas

## Finalización integral — 5 de diciembre de 2026

Ejecuciones reales en la computadora de desarrollo. Las pruebas que modifican datos corren sobre la base **aislada** `labcontrol_pruebas` (mismas migraciones, roles reales); la base de desarrollo solo recibió la importación del inventario (tras un respaldo) y pruebas manuales que se revirtieron.

| Suite | Comando | Resultado |
| --- | --- | --- |
| Tipos | `npm run typecheck` | 0 errores |
| Linter | `npm run lint` | 0 problemas |
| Unitarias | `npm test` | **92/92** (10 archivos; incluye importador con libro sintético y `calcularMovimientos`) |
| Flujo HTTP | `npm run test:flujo` (servidor en marcha) | **39/39** |
| RLS y triggers | `npm run test:rls` | **85/85** (mapa, prácticas, uso inmutable, incidencias por rol) |
| Concurrencia | `npm run test:concurrencia` | **12/12** (dos administradores a la vez, misma posición, uso durante un traslado) |
| Escenarios de aceptación | `npm run test:escenarios [-- libro.xlsx]` | **19/19 automáticos + 1 manual** (teléfono), con el inventario real y con un libro sintético |
| Compilación | `npm run build` | Correcta (22 rutas) |

### Escenarios (`scripts/probar-escenarios.ts`)

1 importar · 2 reimportar sin duplicar · 3 ficha con todos los componentes · 4 equipo sin ubicación · 5 asignar · 6 trasladar · 7 intercambiar · 8 guardar (versión + auditoría) · 9 persistencia al recargar · 10 historial · 11 no autorizados · 12 duplicados · 13 pendientes · 14 ingreso y uso (posición y responsable) · 15 finalizar · 16 incidente completo · 17 prácticas (zona separada) · 18 sillas · 19 código de monitor que la reimportación no revierte · 20 teléfono (manual, 375×812: mapa, editor con barra inferior, inventario).

### Verificación manual en el navegador

- Editor: intercambio tocando, arrastre con mouse, deshacer, retirar, rechazo de zona de prácticas, guardado y auditoría; conflicto de versión (otro administrador guardó antes) con «Recargar».
- Teléfono (375×812): selección por toque, intercambio, barra inferior con Guardar/Deshacer/errores.
- Ficha: categoría bloqueada si el equipo está ubicado; historial de ubicaciones.

---

## Avance 1 — 30 de noviembre de 2026

Fecha: 30 de noviembre de 2026 (hora de Honduras). Equipo: computadora de desarrollo descrita en [ENTORNO.md](ENTORNO.md). Todos los resultados provienen de ejecuciones reales; las salidas completas están en `Evidencias/` de la entrega.

## Resumen

| # | Prueba | Método | Resultado |
| --- | --- | --- | --- |
| 1 | Instalación del entorno | winget + verificación de versiones | Pasa |
| 2 | Ejecución de Next.js | `npm run dev`, navegación real | Pasa |
| 3 | Conexión a PostgreSQL | Prisma con rol `labcontrol_app` | Pasa |
| 4 | Migraciones | `prisma migrate dev` / 4 migraciones aplicadas | Pasa |
| 5 | Seed idempotente | dos ejecuciones, conteos iguales (2 usuarios, 20 estaciones, 95 componentes) | Pasa |
| 6 | Registro de computadoras | Interfaz: alta de `EST-40` | Pasa |
| 7 | Registro de componentes | Interfaz: alta de `DEMO-CAB-40-1` asociado a `EST-40` | Pasa |
| 8 | Rechazo de códigos duplicados | Interfaz: `est-21` (estación) y `DEMO-MON-21` (componente) | Pasa — mensajes “Ya existe…” |
| 9 | Normalización de códigos | `est-21` → `EST-21`, `demo-cab-40-1` → `DEMO-CAB-40-1` | Pasa |
| 10 | Ejecución del script PowerShell | `capturar-hardware.ps1` sin y con servidor (≈7 s) | Pasa |
| 11 | Recepción de datos de hardware | `POST /api/capturas` con autorización temporal | Pasa — HTTP 201 |
| 12 | Validación de datos | JSON inválido 400, formato 422, >64 KB 413, sin token 401 | Pasa |
| 13 | Autorización de un solo uso | reutilizar el token | Pasa — rechazado |
| 14 | Persistencia en PostgreSQL | consulta SQL de `capturas_hardware` | Pasa |
| 15 | Ficha técnica | `/inventario/EXT-PRUEBA-01` con datos automáticos y manuales diferenciados | Pasa |
| 16 | Persistencia tras recargar | recarga de la ficha y del mapa | Pasa |
| 17 | Políticas RLS | `npm run test:rls` | **28/28** pasan |
| 18 | Pruebas funcionales | `npm run test:flujo` | **25/25** pasan |
| 19 | Acceso OTP real | correo en Mailpit, código incorrecto rechazado, correcto acepta | Pasa |
| 20 | Dominio institucional | `alumno@unah.hn` rechazado en cliente; casos de servidor en test:flujo; CHECK en BD | Pasa |
| 21 | Respuesta neutra | `noregistrado@unah.edu.hn`: mismo mensaje, 0 correos enviados | Pasa |
| 22 | Autorización por rol | ingeniero en `/administracion` → redirigido | Pasa |
| 23 | Revocación inmediata | desactivar usuario con sesión abierta → enviado a `/acceso` | Pasa |
| 24 | Cookies HttpOnly | `document.cookie` no expone `lc_*` | Pasa |
| 25 | Ocupación simultánea | índice único parcial (test RLS) + selección múltiple en mapa | Pasa |
| 26 | TypeScript | `tsc --noEmit` | Pasa — 0 errores |
| 27 | Linter | `eslint` | Pasa — 0 problemas |
| 28 | Compilación de producción | `next build` | Pasa — 14 rutas |
| 29 | Diseño responsive | 375×812 y 1024/1366 px; sin desplazamiento horizontal | Pasa |

## Pruebas RLS (`npm run test:rls`)

Se conectan con los privilegios reales de `labcontrol_app` y `labcontrol_migrator`; todo ocurre en transacciones revertidas.

```
PASA  | Rol de ejecución sin SUPERUSER ni BYPASSRLS
PASA  | Sin contexto no se leen estaciones (denegación por defecto)
PASA  | Sin contexto no se leen usuarios
PASA  | La aplicación no accede a _prisma_migrations
PASA  | La aplicación no puede ejecutar DDL
PASA  | Ingeniero solo ve su propio usuario
PASA  | Ingeniero puede consultar estaciones
PASA  | Ingeniero no puede registrar estaciones
PASA  | Ingeniero no puede modificar estaciones
PASA  | Ingeniero no puede modificar componentes
PASA  | Ingeniero no puede elevar su propio rol
PASA  | Ingeniero no consulta la auditoría
PASA  | Ingeniero no consulta códigos OTP
PASA  | Ingeniero no registra entradas a nombre de otro usuario
PASA  | Nadie puede borrar la auditoría (sin privilegio DELETE)
PASA  | Un rol inyectado en el contexto no otorga permisos
PASA  | Ingeniero no ve el historial de entradas de otros usuarios
PASA  | Se impide ocupar simultáneamente una estación
PASA  | Administrador consulta todos los usuarios
PASA  | Administrador puede registrar estaciones
PASA  | Administrador consulta la auditoría
PASA  | Se rechaza un correo estudiantil @unah.hn (CHECK)
PASA  | Se rechaza un correo externo (CHECK)
PASA  | Se rechaza un correo sin normalizar (CHECK)
PASA  | Un usuario revocado pierde acceso inmediatamente
PASA  | El contexto se descarta al finalizar la transacción
PASA  | El propietario no omite las políticas (FORCE RLS)
PASA  | Todas las tablas de negocio tienen RLS habilitado y forzado
Total: 28 · Pasan: 28 · Fallan: 0
```

## Defectos encontrados y corregidos durante las pruebas

| Defecto | Causa | Corrección |
| --- | --- | --- |
| La función `lc.rol_actual()` fallaba con “permission denied for schema public” | Faltaba `USAGE` del rol `labcontrol_rls` | Migración `permisos_funcion_rls` |
| Solicitar OTP fallaba al auditar | `INSERT … RETURNING` exige que la fila sea legible bajo RLS; la auditoría solo la lee el administrador | Auditoría y capturas en contexto sistema se insertan con `createMany` (sin `RETURNING`) |
| La detección de cambios no veía la captura anterior en contexto sistema | Sin política de lectura | Migración `capturas_lectura_sistema` |
| Mensaje de error del script fallaba con `Set-StrictMode` | Acceso a `ErrorDetails` nulo | Lectura segura del cuerpo de la respuesta |
| `npm` bloqueado por la política de ejecución | Política predeterminada de Windows | Uso de `npm.cmd` (sin cambiar la política) |
| Formularios se vaciaban tras un error | Restablecimiento automático de React 19 | Se devuelven y restauran los valores enviados |
| Desbordamiento horizontal en el dashboard | Columna `1fr` con texto truncado | `minmax(0, 1fr)` |

## Pruebas del control de acceso y uso (Colaboradora 2)

Resultados del 4 de diciembre de 2026 en la computadora de desarrollo:

| Prueba | Comando | Resultado | Qué comprueba |
| --- | --- | --- | --- |
| Unitarias | `npm test` | 68/68 | QR rotativo y redes (CIDR), IP detrás de proxy, rangos en hora de Honduras, CSV seguro, agregación de horas (incluye usos que cruzan la medianoche) |
| RLS | `npm run test:rls` | 60/60 | Secciones 13 a 16: autorregistro de estudiantes, una estación por estudiante, cierre por el personal con motivo, cierre automático, historial solo propio |
| Concurrencia | `npm run test:concurrencia` | 6/6 | Dos peticiones simultáneas: misma estación y mismo estudiante; solo una gana |
| Flujo HTTP | `npm run test:flujo` | 39/39 | Dominio estudiantil, `/registro` con QR vigente, anterior y vencido, rutas nuevas protegidas, CSP |
## No probado en este avance

- Envío real por Brevo o SMTP institucional (no hay credenciales autorizadas; solo buzón local).
- Despliegue en el VPS y HTTPS.
- Captura en computadoras del laboratorio (solo en el equipo externo de pruebas).
- Pruebas automatizadas de interfaz de extremo a extremo (las pruebas de interfaz fueron manuales en navegador).
