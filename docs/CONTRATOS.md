# Contratos de integración y arquitectura compartida

Acuerdos mínimos para que la **Colaboradora 1 (inventario)** y la **Colaboradora 2 (accesos y control de uso)** trabajen en paralelo sin crear estructuras incompatibles. Para cambiar un contrato hay que abrir un Issue con la etiqueta `contrato` y obtener la aprobación de la otra colaboradora **antes** de implementarlo.

> La arquitectura existente **se conserva**: monolito Next.js 16 + PostgreSQL 17 + Prisma 7 + RLS. No se introducen microservicios, ORM alternativos ni otra base de datos.

## 1. Arquitectura general

```
Teléfono / PC ──HTTPS──► Next.js 16 (un solo proceso)
                         ├─ src/proxy.ts            protección optimista de rutas
                         ├─ src/app/(portal)/*      páginas privadas (Server Components)
                         ├─ src/app/acciones/*.ts   Server Actions por módulo
                         ├─ src/app/api/*           rutas HTTP con autorización propia
                         └─ src/lib/*               servicios de servidor
                                  │ conContexto() → rol labcontrol_app + RLS
                                  ▼
                           PostgreSQL 17 (única fuente de verdad)
```

## 2. Estructura de carpetas y propietarios

| Ruta | Propietaria | Notas |
| --- | --- | --- |
| `src/app/(portal)/inventario/**` | C1 | Estaciones, componentes, fichas |
| `src/app/(portal)/inventario/importar/**` *(nueva)* | C1 | Importador de Excel |
| `src/app/(portal)/incidencias/**` *(nueva)* | C1 | Listado y seguimiento de incidencias |
| `src/app/acciones/inventario.ts` | C1 | |
| `src/app/acciones/incidencias.ts` *(nueva)* | C1 | Mover aquí `reportarFalla` y `resolverIncidencia` desde `laboratorio.ts` (coordinarlo con C2 en el mismo PR) |
| `src/lib/importacion/**` *(nueva)* | C1 | Lectura, validación y confirmación del Excel |
| `src/lib/hardware.ts`, `src/lib/capturas.ts`, `scripts/capturar-hardware.ps1` | C1 | Módulo 2 |
| `prisma/seed.ts`, `prisma/datos/**` | C1 | Datos sintéticos |
| `src/app/acceso/**`, `src/app/registro/**` *(nueva)* | C2 | Acceso docente y flujo QR de estudiantes |
| `src/app/qr/**` | C2 | QR imprimible y pantalla rotativa |
| `src/app/(portal)/laboratorio/**` | C2 | Mapa y uso |
| `src/app/(portal)/historial/**`, `src/app/(portal)/reportes/**` *(nueva)* | C2 | Reportes de uso. Los reportes de inventario van en `reportes/inventario` (C1) |
| `src/app/(portal)/administracion/**`, `src/app/acciones/administracion.ts` | C2 | Usuarios y roles |
| `src/app/acciones/laboratorio.ts` | C2 | Entrada, uso, salida |
| `src/lib/auth/**`, `src/lib/correo.ts`, `src/lib/mail.ts`, `src/lib/limite.ts`, `src/proxy.ts`, `src/app/api/auth/**` | C2 | Mecanismo único de autenticación |
| `src/lib/mapa.ts`, `src/lib/estado.ts` | C2 | `estado.ts` es un contrato: ver §5 |
| **Compartidos** `prisma/schema.prisma`, `prisma/migrations/**` | Custodia C1 | Ver §3 |
| **Compartidos** `src/components/**`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/(portal)/layout.tsx`, `src/lib/db.ts`, `src/lib/env.ts`, `src/lib/consultas.ts`, `src/lib/formato.ts`, `src/lib/auditoria.ts` | Ambas | Cambios pequeños, en un PR aparte o señalados en la descripción |
| **Compartidos** `package.json`, `package-lock.json`, `.env.example`, `next.config.ts`, `eslint.config.mjs`, `tsconfig.json`, `vitest.config.mts` | Ambas | Toda dependencia nueva se justifica en el PR |
| `.github/**`, `docs/EQUIPO.md`, `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md` | Propietario | Cambios mediante PR con aprobación del propietario |

**`src/lib/consultas.ts`:** las consultas nuevas van en archivos de módulo (`src/lib/consultas/inventario.ts` para C1, `src/lib/consultas/uso.ts` para C2). Así se evita editar el mismo archivo.

## 3. Base de datos y migraciones (estrategia única)

- **Única herramienta:** Prisma Migrate. Se edita `prisma/schema.prisma` y se ejecuta `npx prisma migrate dev --name <verbo_objeto>` (por ejemplo `agregar_rol_estudiante`).
- **Políticas RLS, CHECK e índices parciales:** migración SQL creada con `npx prisma migrate dev --create-only --name <nombre>` y editada a mano. Toda tabla nueva **debe** tener `ENABLE` y `FORCE ROW LEVEL SECURITY`, políticas y una prueba en `scripts/probar-rls.ts`.
- **Nunca** se edita una migración que ya está en `develop`.
- **Custodia:** C1 revisa todos los cambios de esquema. C2 propone los cambios de usuarios, sesiones y autenticación en PR **pequeños y tempranos**, solo con el esquema y la migración, para que C1 los integre antes de construir encima.
- **Conflicto de migraciones:** si dos PR crean migraciones en paralelo, la segunda en fusionarse actualiza su rama con `develop`, borra **su propia** carpeta de migración (todavía no fusionada) y la vuelve a generar con `prisma migrate dev`. Después ejecuta `npm run test:rls`.
- **Datos sintéticos:** todo código inventado empieza por `DEMO-`, y las filas sintéticas llevan `es_sintetica` o `es_sintetico = true`.

### Cambios de esquema ya acordados

| Cambio | Lo propone | Lo revisa | Issue |
| --- | --- | --- | --- |
| `enum Rol` + `ESTUDIANTE`; el CHECK de `usuarios.correo` depende del rol (dominio docente para ADMINISTRADOR e INGENIERO, dominio estudiantil para ESTUDIANTE) | C2 | C1 | ACC-01 |
| Tabla `importaciones` (lote: archivo, hash SHA-256, usuario, fecha, totales, estado) y `importaciones_filas` (fila, entidad, acción, errores JSONB) | C1 | C2 | INV-06 |
| `incidencias`: `asignada_a_id` (opcional), `actualizada_en`; tabla `incidencias_eventos` (cambios de estado y comentarios) | C1 | C2 | INV-07 |
| `sesiones_uso`: `cerrada_por` (`USUARIO`, `SALIDA`, `ADMIN`, `AUTOMATICO`) y `motivo_cierre` | C2 | C1 | ACC-06 |
| `estaciones`: decisión sobre `numero_caja` único (según el Excel real) | C1 | C2 | INV-02 |

## 4. Matriz de permisos (se aplica en servidor **y** en RLS)

| Acción | ADMINISTRADOR | INGENIERO (docente) | ESTUDIANTE | Sin sesión |
| --- | :-: | :-: | :-: | :-: |
| Ver mapa y disponibilidad | ✅ | ✅ | ✅ (vista simplificada) | ❌ |
| Registrar entrada / salida propia | ✅ | ✅ | ✅ (solo con QR válido) | ❌ |
| Usar estaciones | ✅ (varias) | ✅ (hasta 10) | ✅ **(1 a la vez)** | ❌ |
| Liberar su propia estación | ✅ | ✅ | ✅ | ❌ |
| Reportar falla | ✅ | ✅ | ✅ | ❌ |
| Supervisar sesiones de uso activas | ✅ | ✅ | ❌ | ❌ |
| Cerrar la sesión de uso de otra persona | ✅ | ✅ (con motivo) | ❌ | ❌ |
| Gestionar incidencias (en proceso / resolver) | ✅ | ✅ | ❌ | ❌ |
| Ver inventario y fichas | ✅ | ✅ | ❌ | ❌ |
| Crear o editar estaciones y componentes | ✅ | ❌ | ❌ | ❌ |
| Importar Excel | ✅ | ❌ | ❌ | ❌ |
| Generar token de captura de hardware | ✅ | ❌ | ❌ | ❌ |
| Historial completo y reportes | ✅ | ✅ (lectura) | Solo el propio | ❌ |
| Autorizar o revocar docentes, cambiar roles | ✅ | ❌ | ❌ | ❌ |
| Panel administrativo | ✅ | ❌ | ❌ | ❌ |

- Docentes e ingenieros: **deben estar autorizados previamente** por un administrador.
- Estudiantes: se **registran solos** la primera vez que verifican su correo estudiantil mediante el flujo QR. No ven el portal: se les redirige a `/registro`.
- Guardias de servidor (en `src/lib/auth/sesion.ts`, C2): `requerirUsuario`, `requerirAdmin`, `exigirUsuario`, `exigirAdmin` y, nuevas, `requerirPersonal` / `exigirPersonal` (ADMINISTRADOR o INGENIERO) y `requerirEstudiante`. **C1 las usa y no crea guardias propias.**

## 5. Estados válidos

| Concepto | Valores | Fuente | Visual (mapa) |
| --- | --- | --- | --- |
| Estado administrativo de la estación (`EstadoEstacion`) | `OPERATIVA`, `FALLA`, `MANTENIMIENTO`, `BAJA` | C1 | — |
| Estado visual (`EstadoVisual`, `src/lib/estado.ts`) | `disponible` (verde), `ocupada` (rojo), `falla` (ámbar), `mantenimiento` (gris claro, ⚙), `fuera_servicio` (gris oscuro con borde punteado, ✕; corresponde a `BAJA`; ACC-07) | Derivado | Siempre símbolo + texto, nunca solo color |
| Prioridad del estado visual | fuera de servicio (`BAJA`) > mantenimiento > falla (estado `FALLA` **o** incidencia no resuelta) > ocupada > disponible | `estadoVisual()` | Con pruebas unitarias |
| Componente | `OPERATIVO`, `DANADO`, `RETIRADO` | C1 | — |
| Incidencia | `ABIERTA` → `EN_PROCESO` → `RESUELTA` (se puede pasar de `ABIERTA` a `RESUELTA` directamente) | C1 | Una incidencia no resuelta bloquea el uso |

**Contrato entre inventario y mapa:** el mapa (C2) **solo lee** `estaciones.estado`, las incidencias no resueltas y las sesiones de uso abiertas, mediante la consulta de mapa existente. C1 **no** cambia la firma de `estadoVisual()` sin un Issue `contrato`. Si C1 añade un estado (por ejemplo `BAJA` diferenciada), primero actualiza `estado.ts` y sus pruebas en un PR pequeño.

## 6. Contratos de Server Actions y API

Convención de respuesta de toda acción de formulario:

```ts
export type EstadoAccion = { ok?: boolean; error?: string; mensaje?: string; errores?: Record<string, string> };
```

- Se valida con Zod en el servidor; los errores de usuario **se devuelven** (`{ error }`) y no se lanzan.
- Los errores no esperados se lanzan y quedan en el registro del servidor; nunca se muestran trazas al usuario.
- Unicidad: se detecta con `esErrorUnico()` / `camposErrorUnico()` (`src/lib/db.ts`).
- Toda escritura relevante llama a `auditar(tx, {...})` dentro de la **misma** transacción.

| Acción / ruta | Responsable | Firma |
| --- | --- | --- |
| `registrarEntrada()` / `registrarSalida()` | C2 | `() => Promise<EstadoAccion>` |
| `usarEstaciones(ids)` | C2 | `(ids: string[]) => Promise<EstadoAccion>`; con rol ESTUDIANTE, `ids.length === 1` |
| `liberarEstacion(usoId)` | C2 | `(usoId: string) => Promise<EstadoAccion>` |
| `cerrarUsoAjeno(usoId, motivo)` *(nueva)* | C2 | Personal; registra `cerrada_por = ADMIN` |
| `reportarFalla(estacionId, descripcion)` | C1 (se mueve a `incidencias.ts`) | Sin cambio de firma: el mapa la sigue llamando |
| `cambiarEstadoIncidencia(form)` *(nueva)* | C1 | Personal |
| `previsualizarImportacion(form)` *(nueva)* | C1 | Admin; devuelve `ResumenImportacion` sin escribir |
| `confirmarImportacion(loteId)` *(nueva)* | C1 | Admin; transacción única e idempotente |
| `POST /api/capturas` | C1 | Sin cambios |
| `GET /api/auth/renovar` | C2 | Sin cambios |
| `GET /api/laboratorio/estado` *(nueva, opcional)* | C2 | JSON `EstacionMapa[]` para el refresco periódico; requiere sesión |

## 7. Tipos TypeScript compartidos

- Los tipos de entidades salen **siempre** de Prisma: `import type { Estacion } from "@/generated/prisma/client"` y los enums de `@/generated/prisma/enums`. No se duplican interfaces de entidades.
- Los tipos de vista (DTO) se declaran junto a la consulta que los produce (`src/lib/consultas/*.ts`) y se exportan:

```ts
// C2 — mapa
export type EstacionMapa = {
  id: string; codigo: string; numero: number; posX: number | null; posY: number | null;
  estado: EstadoEstacion; ocupada: boolean; fallasAbiertas: number; usoPropioId: string | null;
};
// C1 — importador
export type ErrorImportacion = { hoja: string; fila: number; columna?: string; codigo: string; mensaje: string };
export type ResumenImportacion = {
  loteId: string; archivo: string; hash: string;
  estaciones: { nuevas: number; actualizadas: number; sinCambios: number };
  componentes: { nuevos: number; actualizados: number; sinCambios: number };
  errores: ErrorImportacion[]; advertencias: ErrorImportacion[];
};
```

## 8. Convenciones de nombres

| Elemento | Convención | Ejemplo |
| --- | --- | --- |
| Código, rutas, variables | Español, `camelCase` | `registrarEntrada`, `sesionUso` |
| Componentes React | `PascalCase` | `TarjetaEstacion` |
| Archivos | `kebab-case` o una palabra | `formulario-estacion.tsx` |
| Tablas y columnas SQL | `snake_case` plural (`@@map`) | `sesiones_uso.inicio_en` |
| Enums | `MAYUSCULAS` | `EN_PROCESO` |
| Códigos lógicos | Mayúsculas con guion | `EST-21`, `LAB-IS-01` |
| Códigos sintéticos | Prefijo `DEMO-` | `DEMO-MON-21` |
| Ramas | `feat/…`, `fix/…`, `docs/…`, `test/…` | `fix/importacion-duplicados` |
| Commits | Conventional Commits en español | `feat(inventario): …` |

## 9. Variables de entorno

Las existentes están en `.env.example`. Las nuevas se agregan **ahí** con un valor de ejemplo, se validan en `src/lib/env.ts` y se documentan en el PR.

| Variable nueva (planificada) | Responsable | Ejemplo | Uso |
| --- | --- | --- | --- |
| `DOMINIOS_DOCENTES` | C2 | `unah.edu.hn` | Lista separada por comas. **Pendiente de confirmar** con la institución. |
| `DOMINIOS_ESTUDIANTES` | C2 | `unah.hn` | Ídem. **Pendiente de confirmar.** |
| `QR_SECRETO` | C2 | aleatorio de 32 bytes o más | Firma del QR rotativo |
| `QR_VENTANA_SEGUNDOS` | C2 | `120` | Vigencia de cada código QR |
| `LAB_REDES_PERMITIDAS` | C2 | *(vacío)* | CIDR opcional de la red del laboratorio |
| `CONFIAR_PROXY` | C2 | `false` | Usar `X-Forwarded-For` solo detrás de Nginx |
| `USO_MAX_HORAS` | C2 | `4` | Cierre automático de sesiones abandonadas |
| `IMPORTACION_MAX_MB` | C1 | `5` | Tamaño máximo del Excel |

## 10. Manejo de fechas

Las fechas se generan **en el servidor** (`new Date()` o `now()` de PostgreSQL), se almacenan en UTC (`timestamptz`) y se muestran con `src/lib/formato.ts` (`America/Tegucigalpa`). Nunca se acepta una fecha enviada por el cliente para entradas, salidas o uso.

## 11. Estrategia de pruebas

| Nivel | Herramienta | Dónde | Quién |
| --- | --- | --- | --- |
| Unitarias (lógica pura: validadores, importador, permisos, estados) | Vitest | `tests/unit/**/*.test.ts` | Cada una en su módulo |
| Integración con PostgreSQL (RLS, restricciones, concurrencia) | `tsx` + `pg` | `scripts/probar-rls.ts`, nuevo `scripts/probar-concurrencia.ts` | C1 (RLS de tablas nuevas), C2 (concurrencia de uso) |
| Funcionales HTTP | `tsx` + `fetch` | `scripts/probar-flujo.ts` | Ambas |
| E2E de interfaz (opcional, al final) | Playwright | `tests/e2e/` | Compartida (COM-01) |
| Manuales | Teléfono, tableta, PC | Evidencias en el PR | Ambas |

El CI (`.github/workflows/ci.yml`) ejecuta todo lo anterior salvo E2E y pruebas manuales en cada PR hacia `develop` y `main`.

## 12. Lineamientos visuales

- Se conserva la identidad existente: azul institucional `#142B49`, dorado `#D4AF37`, tokens de `src/app/globals.css` (`text-institucional`, `bg-disponible`, `bg-ocupada`, `bg-falla`, `bg-mantenimiento`, …) y los componentes de `src/components/ui.tsx`.
- No se añaden bibliotecas de componentes (shadcn, MUI, etc.) ni otra paleta.
- Iconos: `lucide-react`. Textos en español. Accesibilidad: el color nunca es el único indicador, y todo se puede usar con teclado.
- Diseño móvil primero para `/registro` (estudiantes con teléfono).
- Referencias visuales: capturas del Avance 1 (carpeta de entrega `06_RECURSOS/Referencias_Visuales`).
