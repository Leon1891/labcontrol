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

## Módulo 1

Estaciones con identificador lógico, código patrimonial, número de serie y número de caja como campos **distintos**. Componentes con tipo, código patrimonial único, marca, modelo y serie. La asociación vive en `asignaciones_componentes`: sustituir un componente cierra la asignación anterior (`retirado_en`) y crea una nueva, conservando el historial. Los cambios relevantes se registran en `auditoria`.

## Módulo 2

`scripts/capturar-hardware.ps1` (PowerShell 5.1+, solo lectura) consulta `Win32_ComputerSystem`, `Win32_ComputerSystemProduct`, `Win32_Processor`, `Win32_PhysicalMemory`, `Win32_DiskDrive`, `MSFT_PhysicalDisk` (tipo de medio), `Win32_VideoController`, `Win32_BaseBoard`, `Win32_BIOS` y `Win32_OperatingSystem` mediante `Get-CimInstance`. Normaliza valores de relleno del firmware a `null`, lista los datos no disponibles y genera JSON (`formato: labcontrol-hardware`, `version: 1.0`).

Flujo con conexión: el administrador genera en la ficha una autorización aleatoria de 256 bits, válida 30 minutos, de un solo uso y ligada a la estación (se guarda solo su SHA-256). El script la envía como `Bearer`. El endpoint valida tamaño (64 KB), JSON y esquema Zod, consume el token de forma atómica y guarda la captura. Cada captura se conserva; una huella SHA-256 del hardware relevante permite marcar cambios entre capturas.

Flujo sin conexión: el script genera el JSON y el administrador lo importa desde la ficha.

## Mapa del laboratorio

Plano en forma de L (`src/lib/mapa.ts`, viewBox 400×600). Distribución **provisional**: estaciones 21–32 en la pared derecha y 33–39 en la pared interior izquierda; VPS arriba a la izquierda; puerta abajo a la derecha. Las coordenadas se guardan por estación (`pos_x`, `pos_y`) y se editan desde la ficha. Cada estación muestra número, símbolo y texto de estado (no depende solo del color), y es accesible por teclado.

## Despliegue previsto

VPS del laboratorio: `docker compose up -d` para PostgreSQL, `npm ci && npm run build && npm start` detrás de un proxy inverso con HTTPS. Configurar `APP_URL`, SMTP real y cookies `Secure` (automático con `NODE_ENV=production`). No desplegado en este avance.
