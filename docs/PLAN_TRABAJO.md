# Plan de trabajo

**Fecha de elaboración:** 3 de diciembre de 2026. Las fechas de entrega **no** se fijan aquí: las acuerdan el propietario y las colaboradoras.

GitHub Issues es la **fuente principal** de seguimiento. El Excel `Seguimiento_Proyecto.xlsx` (paquete de entrega) es un instrumento complementario.

## Etapas (trabajo en paralelo)

| Etapa | Colaboradora 1 | Colaboradora 2 | Bloquea a |
| --- | --- | --- | --- |
| **1. Preparación común** (1–2 días) | Instalación ([INSTALACION_WINDOWS.md](INSTALACION_WINDOWS.md)), `git switch feat/inventario-laboratorio`, ejecución local, lectura de CONTRATOS, EQUIPO y GUIA_GIT | Igual, con `feat/accesos-control-uso` | — |
| **2. Desarrollo independiente** | INV-01 → INV-03, INV-04, INV-02 → INV-05 → INV-06; INV-07; COM-04 | ACC-01 (**PR de esquema primero**, revisado por C1) → ACC-02 → ACC-03 → ACC-04; ACC-05 | ACC-01 desbloquea el resto de C2 |
| **3. Integración progresiva** | INV-08 (estados ↔ mapa), INV-09, INV-10 | ACC-06, ACC-07 (mapa), ACC-08, ACC-09, ACC-11, ACC-12 | PR frecuentes a `develop` con revisión cruzada |
| **4. Inventario definitivo** | INV-12 y INV-13, cuando el propietario entregue el Excel y confirme la distribución | ACC-10, cuando haya SMTP autorizado | Dependencias externas; **no** detienen las etapas 2–3 |
| **5. Pruebas e integración final** | INV-11, COM-06, COM-01 (E2E de inventario) | ACC-13, COM-01 (E2E de accesos) | Pruebas en teléfono y PC, de seguridad, de integridad y de concurrencia |
| **6. Entrega** | COM-02 | COM-02 | PR `develop → main`; la aprobación final es del propietario. COM-03 (VPS) con el propietario |

**Orden crítico:** INV-01 + ACC-01 (esquema compartido) → INV-05/06 (importador) y ACC-03/05 (QR y uso) → INV-08 + ACC-07 (estados en el mapa) → pruebas → COM-02.

**Primeros pasos sin esperar a nadie:** C1 puede empezar INV-03, INV-04 e INV-05 (con el Excel sintético). C2 puede empezar ACC-01 (PR de esquema), ACC-02 y ACC-07.

## Colaboradora 1 — Inventario, base de datos y activos (`feat/inventario-laboratorio`)

| ID | Issue | Tarea | Prioridad | Dificultad | Esfuerzo | Dependencias |
| --- | --- | --- | --- | --- | --- | --- |
| INV-01 | [#2](https://github.com/Leon1891/labcontrol/issues/2) | Coordinar el esquema compartido y documentar el modelo de datos | Alta | Media | 4-6 h | — |
| INV-02 | [#3](https://github.com/Leon1891/labcontrol/issues/3) | Ajustar el catálogo de componentes y los campos de estaciones al inventario real | Media | Media | 4-8 h | INV-01 |
| INV-03 | [#4](https://github.com/Leon1891/labcontrol/issues/4) | Editar componentes y cambiar su estado (operativo, dañado, retirado) | Alta | Media | 6-10 h | — |
| INV-04 | [#5](https://github.com/Leon1891/labcontrol/issues/5) | Búsqueda y filtros de componentes | Media | Baja | 4-6 h | — |
| INV-05 | [#6](https://github.com/Leon1891/labcontrol/issues/6) | Importador de Excel: lectura, validación y vista previa | Alta | Alta | 16-24 h | INV-02 |
| INV-06 | [#7](https://github.com/Leon1891/labcontrol/issues/7) | Importador de Excel: confirmación idempotente, actualizaciones controladas y recuperación | Alta | Alta | 12-20 h | INV-05 |
| INV-07 | [#8](https://github.com/Leon1891/labcontrol/issues/8) | Ciclo completo de incidentes y mantenimiento | Alta | Media | 12-16 h | INV-01 |
| COM-04 | [#15](https://github.com/Leon1891/labcontrol/issues/15) | Mantener las dependencias y la vulnerabilidad de la CLI de Prisma (effect) | Media | Baja | 2-4 h | — |
| INV-08 | [#9](https://github.com/Leon1891/labcontrol/issues/9) | Coherencia entre el estado de la estación, las incidencias y el mapa | Media | Baja | 4-6 h | INV-07 |
| INV-09 | [#10](https://github.com/Leon1891/labcontrol/issues/10) | Reportes de inventario y exportación CSV | Media | Media | 6-10 h | INV-07 |
| INV-10 | [#11](https://github.com/Leon1891/labcontrol/issues/11) | Pruebas del módulo de inventario e importación | Alta | Media | 8-12 h | INV-05; INV-06; INV-07 |
| INV-12 | [#13](https://github.com/Leon1891/labcontrol/issues/13) | Incorporar el Excel definitivo del inventario (bloqueado) | Alta | Media | 4-8 h | INV-06; Excel definitivo (propietario) |
| INV-13 | [#14](https://github.com/Leon1891/labcontrol/issues/14) | Distribución física definitiva de estaciones en el mapa (bloqueado parcial) | Media | Baja | 2-4 h | Confirmación del propietario |
| INV-11 | [#12](https://github.com/Leon1891/labcontrol/issues/12) | Documentación y evidencias del módulo de inventario | Media | Baja | 4-6 h | INV-10 |
| COM-06 | [#16](https://github.com/Leon1891/labcontrol/issues/16) | Scripts de respaldo y restauración de PostgreSQL | Media | Media | 4-6 h | INV-06 |

## Colaboradora 2 — Accesos, QR, mapa y control de uso (`feat/accesos-control-uso`)

| ID | Issue | Tarea | Prioridad | Dificultad | Esfuerzo | Dependencias |
| --- | --- | --- | --- | --- | --- | --- |
| ACC-01 | [#17](https://github.com/Leon1891/labcontrol/issues/17) | Rol ESTUDIANTE y matriz de permisos aplicada en servidor y RLS | Alta | Media | 8-12 h | INV-01 (revisión) |
| ACC-02 | [#18](https://github.com/Leon1891/labcontrol/issues/18) | Dominios institucionales configurables (docentes y estudiantes) | Alta | Baja | 4-6 h | ACC-01 |
| ACC-03 | [#19](https://github.com/Leon1891/labcontrol/issues/19) | Flujo QR del estudiante: correo, verificación y registro desde el teléfono | Alta | Alta | 16-24 h | ACC-01; ACC-02 |
| ACC-04 | [#20](https://github.com/Leon1891/labcontrol/issues/20) | QR rotativo y medidas contra registros fuera del laboratorio | Alta | Media | 10-14 h | ACC-03 |
| ACC-05 | [#21](https://github.com/Leon1891/labcontrol/issues/21) | Control de utilización por rol (estudiantes: una estación) y supervisión docente | Alta | Media | 10-14 h | ACC-01 |
| ACC-06 | [#22](https://github.com/Leon1891/labcontrol/issues/22) | Cierre de sesiones de uso abandonadas | Media | Media | 6-10 h | ACC-05 |
| ACC-07 | [#23](https://github.com/Leon1891/labcontrol/issues/23) | Mapa: actualización periódica, detalle de estación y adaptación a tableta | Alta | Media | 8-12 h | INV-08 (contrato de estados) |
| ACC-08 | [#24](https://github.com/Leon1891/labcontrol/issues/24) | Historial de utilización con filtros, duración y exportación | Media | Media | 10-14 h | ACC-06 |
| ACC-09 | [#25](https://github.com/Leon1891/labcontrol/issues/25) | Reportes administrativos de utilización | Media | Media | 8-12 h | ACC-08 |
| ACC-11 | [#27](https://github.com/Leon1891/labcontrol/issues/27) | Endurecimiento: IP de cliente, límites, CSP y revisión de rutas | Alta | Media | 6-10 h | ACC-03 |
| ACC-12 | [#28](https://github.com/Leon1891/labcontrol/issues/28) | Pruebas de accesos, concurrencia y seguridad | Alta | Media | 10-14 h | ACC-03; ACC-05 |
| ACC-10 | [#26](https://github.com/Leon1891/labcontrol/issues/26) | Correo real configurable (SMTP institucional o Brevo) (bloqueado parcial) | Media | Baja | 4-6 h | Credenciales SMTP (propietario) |
| ACC-13 | [#29](https://github.com/Leon1891/labcontrol/issues/29) | Documentación y evidencias de accesos y control de uso | Media | Baja | 4-6 h | ACC-12 |

## Compartidas y del propietario

| ID | Issue | Tarea | Prioridad | Dificultad | Esfuerzo | Dependencias |
| --- | --- | --- | --- | --- | --- | --- |
| COM-01 | [#30](https://github.com/Leon1891/labcontrol/issues/30) | Pruebas E2E de los flujos principales (Playwright) | Media | Media | 12-16 h | ACC-03; INV-06 |
| COM-02 | [#31](https://github.com/Leon1891/labcontrol/issues/31) | Integración final en develop y PR hacia main | Alta | Media | 8-12 h | Todas las tareas de etapa 2-5 |
| COM-03 | [#32](https://github.com/Leon1891/labcontrol/issues/32) | Despliegue en el VPS del laboratorio (bloqueado) | Media | Media | 10-16 h | COM-02; VPS (propietario) |

## Carga de trabajo

| Responsable | Tareas | Esfuerzo estimado |
| --- | ---: | --- |
| Colaboradora 1 | 15 | 92 – 146 h |
| Colaboradora 2 | 13 | 104 – 154 h |
| Compartidas (E2E, integración final) | 2 | 20 – 28 h |
| Propietario + equipo (VPS) | 1 | 10 – 16 h |

La Colaboradora 1 tiene más tareas pero dos de ellas están bloqueadas y son cortas (INV-12, INV-13). La Colaboradora 2 tiene menos tareas pero de mayor riesgo técnico (QR, concurrencia, seguridad). Las cargas son equivalentes dentro del margen de incertidumbre.

## Tablero

Cree un tablero en GitHub Projects (gratuito):

1. GitHub → su perfil → **Projects** → *New project* → plantilla **Board** → nombre *LabControl*.
2. En *Settings* del campo **Status**, defina las opciones: *Pendiente*, *En progreso*, *En revisión*, *En pruebas*, *Bloqueado*, *Terminado*.
3. *Add items*: escriba `Leon1891/labcontrol` y agregue todos los Issues abiertos (o active *Workflows → Auto-add to project* con el filtro `is:issue`).
4. Active los workflows integrados *Item closed → Terminado* y *Pull request merged → Terminado*.
5. Mueva a *Bloqueado* los Issues con la etiqueta `bloqueado`.
6. Vincule el proyecto al repositorio (pestaña *Projects* del repositorio → *Link a project*).

Alternativa sin tablero: filtros guardados de Issues, por ejemplo `is:open label:colaboradora-1`, `is:open label:bloqueado` y `is:pr is:open`.

## Definición de terminado

### Desarrollo terminado

- [ ] Inventario funcional: estaciones registradas, componentes asociados, códigos únicos y duplicados validados.
- [ ] Importación segura desde Excel (probada con el archivo sintético; con el real si ya se entregó).
- [ ] Base de datos funcional, con persistencia, integridad y RLS en todas las tablas.
- [ ] Autenticación funcional, roles protegidos en servidor y BD, verificación por correo institucional.
- [ ] Acceso mediante QR para estudiantes, con sus limitaciones documentadas.
- [ ] Mapa conectado a datos reales: disponible (verde), ocupada (rojo), falla y fuera de servicio diferenciados.
- [ ] Entradas, salidas, disponibilidad actualizada, prevención de asignaciones simultáneas y sesiones abandonadas.
- [ ] Incidentes con seguimiento e historial; historial de utilización con filtros.
- [ ] Diseño responsivo (teléfono, tableta y PC).
- [ ] CI en verde: tipos, lint, unitarias, RLS, compilación y flujo HTTP.
- [ ] Sin credenciales expuestas y sin vulnerabilidades críticas conocidas sin tratar.
- [ ] Documentación actualizada: instalación, despliegue, respaldo y restauración.
- [ ] Todo integrado en `develop` y PR final hacia `main` abierto.

### Despliegue institucional terminado (aparte)

- [ ] VPS disponible y configurado según [DESPLIEGUE_VPS.md](DESPLIEGUE_VPS.md), con HTTPS.
- [ ] Dominios institucionales confirmados y SMTP autorizado funcionando.
- [ ] Inventario real importado y verificado.
- [ ] Respaldo automático y restauración probados en el VPS.
- [ ] Pruebas de aceptación en el laboratorio con teléfonos reales.

Si el Excel, el correo institucional o el VPS no están disponibles al terminar el desarrollo, los mecanismos quedan preparados y las dependencias se registran como pendientes. **No** se declara el sistema validado en producción hasta probarlo allí.
