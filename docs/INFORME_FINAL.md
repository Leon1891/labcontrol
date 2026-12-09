# Informe final de la entrega — LabControl UNAH

Fecha: 8 de diciembre de 2026, para la presentación del 9 de diciembre.

## 1. Cómo iniciar el sistema

1. Abrir Docker Desktop (el lanzador también lo abre si está cerrado).
2. Doble clic en **LabControl UNAH**, en el escritorio. En unos 60 segundos se abre `http://localhost:3000`.
3. Escribir el correo del administrador y copiar el código de 6 dígitos desde `http://localhost:8025`.
4. Para apagar: **Detener LabControl**.
5. Para mostrar uso e incidencias con datos sintéticos: **LabControl - Demostración (datos de prueba)**, en `http://127.0.0.1:3100`.

| Acceso | Dirección |
| --- | --- |
| Esta computadora | `http://localhost:3000` |
| Teléfonos en la misma red (QR) | `http://<IP-de-la-PC>:3000`; la IP la muestra el lanzador al iniciar |
| Códigos de acceso | `http://localhost:8025` |
| Demostración (datos sintéticos) | `http://127.0.0.1:3100` |

Detalle en [EJECUCION_LOCAL.md](EJECUCION_LOCAL.md).

## 2. Estado inicial encontrado

- La base `labcontrol` mezclaba el inventario real con datos de demostración:
  - 20 estaciones sintéticas `EST-21…EST-40` ubicadas en el mapa.
  - 2 usuarios `*.demo@unah.edu.hn`.
  - 10 usos y 1 incidencia de demostración.
  - Un componente `DEMO-CAB-40-1` y una captura de hardware de un equipo externo.
  - 14 reubicaciones de prueba.
- El seed (`prisma/seed.ts`) volvía a crear esos datos en cada arranque.
- Los 19 monitores de las cajas 21–39 no tenían código.
- Las ramas de las colaboradoras estaban sin integrar: PR #35 y #40 (Dinora: inventario e incidencias) y PR #39 (Lizzy: revisión de accesos).
- No existían estados «Pendiente de registrar» ni «Pendiente de verificación», ni un panel para completarlos.
- El lanzador de Windows recompilaba de forma poco fiable, no comprobaba que el servidor respondiera ni tenía cómo detenerse.

## 3. Problemas detectados y corregidos

| Problema | Corrección |
| --- | --- |
| Datos de demostración en la base real y en el seed | Base final reconstruida solo con el Excel institucional y `Monitores.xlsx`. El seed crea únicamente la estructura del laboratorio. Los datos sintéticos solo se cargan en bases cuyo nombre contiene «prueba». La base anterior se conserva intacta como `labcontrol_anterior_20261208`. |
| Las pruebas podían escribir en la base real (una de ellas dejó la silla F-42659 como «dañada») | `scripts/solo-pruebas.ts`: las pruebas RLS, de concurrencia y de flujo, y el generador de evidencias, se niegan a ejecutarse fuera de una base de pruebas. |
| Se podía guardar «Pendiente» como código | CHECK en la base, validación en formularios y prueba unitaria. |
| Búsqueda por número de caja con una expresión regular rota (`/^d{1,4}$/`) | Corregida a `/^\d{1,4}$/`. |
| Restaurar con `--no-owner` dejaba la copia sin datos visibles para la aplicación (las funciones de RLS cambiaban de propietario) | Procedimiento y scripts corregidos; restauración verificada. |
| Las cookies `Secure` impedían iniciar sesión desde teléfonos por HTTP en la red local | Opción `COOKIE_SEGURA`: automática en el VPS (HTTPS) y desactivada solo en el modo local. |
| El panel principal contaba como «en el mapa» las computadoras sin ubicar | Ahora cuenta solo las ubicadas y avisa cuántas faltan. |
| Conflictos al integrar las ramas (incidencias duplicadas en dos módulos, migración con políticas repetidas) | Un único módulo de incidencias; la migración de Dinora se dejó sin la parte duplicada. |

## 4. Funcionalidades completadas en esta entrega

- **Inventario pendiente** (`/inventario/pendientes`):
  - Avance real, equipos completos, equipos con pendientes, componentes sin registrar y por verificar.
  - Tabla por tipo, filtros y edición directa.
- **Edición de componentes:**
  - Código, serie y número de parte.
  - Verificación física con nota.
  - Mensajes claros ante códigos duplicados.
  - Registro de quién modificó cada dato y cuándo.
- **Estado operativo auditado y separado del estado del inventario:** operativa, falla, mantenimiento o baja. Se bloquea si hay un uso abierto.
- **Integración idempotente de 19 monitores Dell P2725H** (G-16032 a G-16014) por equipo.
- **Mapa:** muestra los pendientes de cada computadora y la sección «sin ubicación asignada».
- **Incidencias con ciclo completo** (aporte de Dinora), integrado con el mapa y la ficha técnica.
- **Acceso local:**
  - Lanzador, detención y entorno de demostración con accesos directos e iconos.
  - Comprobación de salud (`/api/salud`).
  - QR en la red local.
- **Administrador:** se registra con datos reales (`admin:registrar`). Mientras no exista el correo institucional, hay un **modo presentación** con una única cuenta temporal de correo personal, marcada y protegida en la base, que se retira con un comando.
- **Respaldo y restauración:** verificados con SHA-256.
- **Documentación:** ejecución local, guía de defensa, pendientes y respaldos.

## 5. Aportes del equipo (autoría conservada con merge commits)

| Integrante | Aportes integrados |
| --- | --- |
| Dorian Alberto Sobalvarro Mejía (`Leon1891`) | Arquitectura, base de datos y RLS, mapa dinámico, importación del inventario real y de monitores, inventario pendiente, lanzador, respaldos, integración y documentación. |
| Lizzy Cáceres (`lizzy2811`) | Control de acceso y uso por rol, QR de estudiantes, historial, reportes, correo (PR #34); revisión de accesos con la cuenta de estudiante al verificar el código (PR #39). |
| Dinora (`Dinora965`) | Edición, estados, búsqueda y filtros del inventario (PR #35); ciclo completo de incidencias (PR #40). |

## 6. Datos ficticios eliminados

En la base anterior se encontraron y quedaron fuera de la base final:

- 20 estaciones sintéticas.
- 2 usuarios de demostración.
- 10 usos y 1 incidencia de demostración.
- 2 sesiones de laboratorio.
- 1 componente `DEMO-CAB-40-1`.
- 1 equipo externo de pruebas con su captura.
- 14 reubicaciones de prueba.
- La auditoría `SEED_DEMOSTRACION`.

La verificación automática (`npm run datos:verificar`) sobre la base final da **0 en los 14 controles**.

## 7. Datos reales de la base final

| Indicador | Valor |
| --- | ---: |
| Equipos | 23 (19 cajas y 4 de prácticas) |
| Componentes | 188 |
| Confirmados | 134 |
| Pendientes de registrar | 17 |
| Pendientes de verificación | 37 |
| **Avance real del inventario físico** | **71,3 %** |
| Equipos con inventario completo | 7 de 23 |
| Monitores con código | 23 de 23 (19 de `Monitores.xlsx` y 4 del Excel) |
| Sillas | 21 |
| Usuarios | 1 (administrador de presentación) |
| Usos, incidencias y mantenimientos | 0 (no se inventan) |
| Equipos ubicados en el mapa | 0 (posición física por confirmar) |

**Avance del software**, medido aparte del inventario y estimado sobre los requisitos del proyecto: **95 %**.

- Todas las funciones previstas están implementadas y probadas.
- Lo que falta es infraestructura institucional: VPS, dominio, HTTPS, correo institucional y logotipo oficial de la UNAH.

## 8. Pruebas ejecutadas (8/12/2026)

| Prueba | Resultado |
| --- | --- |
| Compilación de producción (`next build`) | Correcta |
| TypeScript y ESLint | Sin errores |
| Unitarias (Vitest) | 135 / 135 |
| Seguridad por filas (RLS) | 89 / 89 |
| Concurrencia | 12 / 12 |
| Flujo HTTP contra el servidor de producción | 39 / 39 |
| Escenarios de negocio | 19 / 19 y 1 manual (teléfono) |
| Importación repetida de inventario y monitores | Sin cambios ni duplicados |
| Persistencia y reinicio con los accesos directos | Mismos datos; arranque en 56 s; sin instancias duplicadas |
| Respaldo y restauración en base aparte | Conteos idénticos; la aplicación lee la copia |
| Acceso desde la red local | `/api/salud` responde por la IP de la red |
| Inicio de sesión con la cuenta de presentación | El código llega al buzón local |
| Ausencia de datos ficticios en la base real | 14 / 14 controles en 0 |

Las pruebas con datos usan la base aislada `labcontrol_pruebas`.

## 9. Limitaciones conocidas

- 54 códigos por completar o verificar físicamente; la lista se entrega en privado.
- Las 23 computadoras no están ubicadas en el mapa, porque falta confirmar su posición. Mientras tanto no se puede registrar su uso: la base exige una ubicación.
- Los correos salen a un buzón local (Mailpit), no al correo real.
- Despliegue en el VPS documentado pero no ejecutado.
- Reglas de Windows que permiten Node.js en redes públicas: creadas al instalar Node.js y no modificadas (ver [PENDIENTES.md](PENDIENTES.md)).
