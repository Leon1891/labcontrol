# Arquitectura

## Visión general

Monolito modular en Next.js (App Router). La misma aplicación sirve la interfaz, las acciones del servidor y dos rutas API. PostgreSQL es la única fuente de verdad.

```
 Teléfono / PC del docente            PC a inventariar
        │ HTTPS (cookies HttpOnly)           │ POST /api/capturas (Bearer temporal)
        ▼                                     ▼
 ┌──────────────────────── Next.js 16 ────────────────────────┐
 │ proxy.ts  → verificación optimista del JWT / renovación     │
 │ Server Components (páginas)  ·  Server Actions (formularios)│
 │ src/lib: auth · db (conContexto) · correo · hardware · ...  │
 └───────────────┬──────────────────────────────┬─────────────┘
                 │ rol labcontrol_app (sin DDL,   │ SMTP
                 │ sin BYPASSRLS) + contexto RLS  ▼
                 ▼                          Mailpit (dev) / Brevo o SMTP institucional (prod)
          PostgreSQL 17 (RLS forzado)
```

## Estructura

```
prisma/                 esquema, migraciones (SQL con RLS) y seed
scripts/                capturar-hardware.ps1, pruebas, utilidades
src/proxy.ts            protección optimista de rutas
src/lib/                lógica de servidor reutilizable
  auth/                 jwt.ts, otp.ts, sesion.ts
  db.ts                 Prisma + conContexto() (contexto RLS por transacción)
  correo.ts             regla de dominio docente
  hardware.ts           esquema Zod de capturas, huella de cambios
  consultas.ts          lecturas para las páginas
src/app/
  acceso/               inicio de sesión OTP
  (portal)/             Inicio, Laboratorio, Inventario, Historial, Administración
  acciones/             Server Actions por módulo
  api/capturas          recepción de capturas de hardware
  api/auth/renovar      renovación del JWT
docker/postgres/init    creación de roles de base de datos
```

## Decisiones técnicas

| Decisión | Motivo |
| --- | --- |
| Monolito Next.js | Un solo despliegue en el VPS del laboratorio; mantenimiento sencillo. |
| Prisma 7 con `@prisma/adapter-pg` | Tipado completo, migraciones reproducibles; el adaptador permite transacciones con `set_config`. |
| RLS + autorización en servidor | Defensa en profundidad: un error en el código no expone datos. |
| Rol derivado en PostgreSQL | El servidor solo informa el identificador del usuario autenticado; el rol se lee de `usuarios` mediante una función `SECURITY DEFINER`. |
| Sin Cache Components | Todas las páginas dependen de la sesión; se renderizan por petición. |
| Tailwind sin librería de componentes | Identidad propia y ligera; shadcn/ui no aportaba valor suficiente en este avance. |
| SVG propio para el mapa | Sin bibliotecas gráficas; posiciones editables por coordenadas. |
| Mailpit en desarrollo | Prueba real del flujo OTP sin enviar correos a Internet. |
| Estado de ocupación derivado | La ocupación se calcula de `sesiones_uso` abiertas; el estado administrativo (operativa, falla, mantenimiento, baja) es independiente. |

## Autenticación

1. El docente escribe su correo; se valida el dominio `@unah.edu.hn` en cliente y servidor.
2. Si el correo está autorizado y activo, se genera un OTP de 6 dígitos (`crypto.randomInt`), se guarda su HMAC-SHA256 y se envía por SMTP. La respuesta es idéntica exista o no el correo.
3. El código vence en 5 minutos, es de un solo uso y admite 5 intentos. Reenvío mínimo cada 60 s; máximo 5 códigos por correo cada 15 min y 20 solicitudes por IP.
4. Al verificar, se crea una fila en `sesiones_auth` (12 h) y se emiten dos cookies HttpOnly: `lc_acceso` (JWT de 15 min) y `lc_sesion` (JWT de renovación).
5. En cada petición el servidor verifica el JWT **y** que la sesión siga vigente y el usuario activo: la revocación es inmediata.
6. `proxy.ts` redirige a `/api/auth/renovar` cuando el JWT de acceso venció, y este lo renueva solo si la sesión sigue válida.

### Estudiantes (ACC-03, ACC-04)

`/registro` es pública, pero solo muestra el formulario con un token de QR vigente. `/qr/pantalla` (personal) muestra un QR que cambia cada `QR_VENTANA_SEGUNDOS`; el token es un HMAC de la ventana de tiempo (`src/lib/qr.ts`) y se acepta la ventana actual o la anterior. Opcionalmente se exige que la IP esté en `LAB_REDES_PERMITIDAS` (solo con `CONFIAR_PROXY=true`). El resto del flujo OTP es el mismo que el del personal (`src/lib/auth/flujo.ts`); la sesión de un estudiante dura 4 h.
Mientras el estudiante no verifica su primer código, no existe su cuenta: el código queda asociado al correo (`codigos_otp.correo`) y la cuenta ESTUDIANTE se crea al verificarlo.

## Control de uso por rol (ACC-05, ACC-06)

| Regla | Dónde se garantiza |
| --- | --- |
| Estudiante: una estación a la vez | Trigger `lc.validar_inicio_uso()` con bloqueo consultivo por usuario (resiste dos peticiones simultáneas) |
| Docente: hasta 10 estaciones | Servidor (`MAXIMO_POR_ROL`) |
| Una estación no tiene dos usos abiertos | Índice único parcial |
| La hora de inicio la pone el servidor | Trigger (`inicio_en := now()`) |
| El personal cierra usos ajenos con motivo | Política `sesiones_uso_update` + CHECK `sesiones_uso_motivo_admin` |
| Cada cierre dice cómo terminó | Columna `cerrada_por` (USUARIO, SALIDA, ADMIN, AUTOMATICO) + CHECK |
| Usos abandonados se cierran solos | `lc.cerrar_usos_abandonados(USO_MAX_HORAS)` en contexto sistema, como máximo una vez por minuto al consultar el mapa |

Los nombres de otras personas solo los ve el personal, mediante `lc.nombres_usuarios()` (SECURITY DEFINER).

## Historial y reportes (ACC-08, ACC-09)

`src/lib/uso.ts` consulta los usos que se traslapan con el rango (hora de Honduras, `src/lib/rango.ts`). `src/lib/reportes-uso.ts` reparte cada uso por estación, día, franja horaria y rol (funciones puras con pruebas). Las exportaciones CSV (`/historial/exportar`, `/reportes/uso/exportar`) incluyen BOM para Excel y neutralizan fórmulas (`=`, `+`, `-`, `@`).
## Módulo 1

Estaciones con identificador lógico, código patrimonial, número de serie y número de caja como campos **distintos**. Componentes con tipo, código patrimonial único, marca, modelo y serie. La asociación vive en `asignaciones_componentes`: sustituir un componente cierra la asignación anterior (`retirado_en`) y crea una nueva, conservando el historial. Los cambios relevantes se registran en `auditoria`.

## Módulo 2

`scripts/capturar-hardware.ps1` (PowerShell 5.1+, solo lectura) consulta `Win32_ComputerSystem`, `Win32_ComputerSystemProduct`, `Win32_Processor`, `Win32_PhysicalMemory`, `Win32_DiskDrive`, `MSFT_PhysicalDisk` (tipo de medio), `Win32_VideoController`, `Win32_BaseBoard`, `Win32_BIOS` y `Win32_OperatingSystem` mediante `Get-CimInstance`. Normaliza valores de relleno del firmware a `null`, lista los datos no disponibles y genera JSON (`formato: labcontrol-hardware`, `version: 1.0`).

Flujo con conexión: el administrador genera en la ficha una autorización aleatoria de 256 bits, válida 30 minutos, de un solo uso y ligada a la estación (se guarda solo su SHA-256). El script la envía como `Bearer`. El endpoint valida tamaño (64 KB), JSON y esquema Zod, consume el token de forma atómica y guarda la captura. Cada captura se conserva; una huella SHA-256 del hardware relevante permite marcar cambios entre capturas.

Flujo sin conexión: el script genera el JSON y el administrador lo importa desde la ficha.

## Mapa del laboratorio

Modelo de **posiciones físicas** (desde la migración `20261205070000_mapa_dinamico_inventario_real`): `areas` → `posiciones` (01–20 en el área de estaciones, P1–P4 en el área de prácticas) → `ubicaciones_estaciones` (qué computadora ocupa cada posición, con historial `desde`/`hasta`). La identidad del equipo (`estaciones.id`, `codigo`) no depende de su posición: reubicar no cambia inventario, incidencias ni historial.

- Plano SVG propio (`src/app/(portal)/laboratorio/plano.tsx`, `src/lib/mapa.ts`) con actualización cada 20 s; cada estación muestra número, símbolo y texto de estado y es accesible por teclado.
- Editor de distribución (`editor-distribucion.tsx`): arrastrar, tocar o intercambiar; los cambios quedan en memoria hasta «Guardar».
- Guardado atómico (`src/lib/distribucion-servidor.ts`): control de versión del laboratorio, candado por estación, índices únicos parciales (una computadora por posición y viceversa) y trigger `lc.validar_ubicacion` (los equipos de prácticas solo en el área de prácticas).
- Inventario real al 9/12/2026: ninguna computadora ubicada todavía; se ubican tras confirmar su posición en el aula.

Detalle: [MAPA_DINAMICO.md](MAPA_DINAMICO.md). Diagramas: [diagramas/arquitectura.svg](diagramas/arquitectura.svg) y [diagramas/flujos-operaciones.svg](diagramas/flujos-operaciones.svg).

## Despliegue previsto

Hoy se ejecuta en una computadora local con Windows (lanzador `scripts/iniciar-labcontrol.ps1`; ver [EJECUCION_LOCAL.md](EJECUCION_LOCAL.md)). Está previsto en el VPS universitario con Node.js, PostgreSQL 17, systemd y Nginx con HTTPS ([DESPLIEGUE_VPS.md](DESPLIEGUE_VPS.md)). **No desplegado**: faltan credenciales y autorización.
