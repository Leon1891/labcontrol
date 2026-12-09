# Mapa dinámico y distribución del laboratorio

## Idea central

El plano define **posiciones físicas**; las computadoras **ocupan** posiciones. La relación se guarda en la base de datos (`ubicaciones_estaciones`) y se cambia desde la interfaz, sin tocar código. El número de caja **no** determina la posición.

```
laboratorios ─┬─ areas (ESTACIONES: LABORATORIO · PRACTICAS: PRACTICAS)
              │     └─ posiciones (01–20, P1–P4; coordenadas del plano)
              └─ estaciones ── ubicaciones_estaciones (desde, hasta, movimiento, usuario)
                                   └─ hasta IS NULL  → ubicación vigente
```

- **Áreas.** Cada área admite solo equipos de su categoría: las computadoras del laboratorio no entran al área de prácticas y viceversa (trigger `lc.validar_ubicacion`, error `ZONA_NO_PERMITIDA`).
- **Historial.** Mover no borra nada: se cierra la ubicación vigente (`hasta = now()`) y se crea otra con el tipo de movimiento (`ASIGNACION`, `TRASLADO`, `INTERCAMBIO`). Retirar del mapa solo cierra la vigente.
- **Sin ubicación.** Un equipo importado o recién registrado queda «sin ubicación asignada» hasta que un administrador lo coloca. No se inventan ubicaciones.

## Reglas de integridad (en la base de datos)

| Regla | Mecanismo |
| --- | --- |
| Una posición con una sola computadora | Índice único parcial `ubicacion_activa_por_posicion` (`hasta IS NULL`) |
| Una computadora en una sola posición | Índice único parcial `ubicacion_activa_por_estacion` |
| Zona según categoría, posición activa, equipo no externo ni de baja | Trigger `lc.validar_ubicacion` |
| No mover equipos en uso | Trigger (`EQUIPO_EN_USO`) + verificación previa en el servidor |
| Uso solo en computadoras ubicadas; el uso guarda la posición del momento y el docente responsable | Trigger `lc.completar_inicio_uso` (`ESTACION_SIN_UBICACION`) |
| Datos de inicio del uso inmutables | Trigger `lc.proteger_uso` (`USO_INMUTABLE`) |
| Solo el administrador modifica la distribución | RLS: `ubicaciones_estaciones` y `laboratorios` escribibles solo por `lc.es_admin()` |
| Uso y traslado simultáneos se serializan | Candado consultivo `lc.bloquear_estacion(estacion)` en ambos caminos |

## Guardado (`aplicarDistribucion`)

`src/lib/distribucion-servidor.ts`, usado por la acción `guardarDistribucion` y por las pruebas de escenarios:

1. **Concurrencia optimista**: `UPDATE laboratorios SET version_distribucion = version + 1 WHERE version = <la del editor>`. Si otro administrador guardó antes, la actualización afecta 0 filas y se responde «conflicto»: el editor ofrece **Recargar**; nada se sobrescribe en silencio.
2. `calcularMovimientos` (`src/lib/distribucion.ts`, función pura con pruebas unitarias) valida pertenencia, duplicados y unicidad final, y clasifica cada movimiento.
3. Candado por estación, verificación de usos abiertos, cierre de las ubicaciones vigentes y alta de las nuevas **en la misma transacción** (los intercambios son atómicos).
4. Auditoría `EQUIPO_REUBICADO` por movimiento: equipo, tipo, posición anterior y nueva, versión y usuario.

## Editor («Editar distribución»)

Ruta `/laboratorio?editar=1`, visible solo para `ADMINISTRADOR`.

| Acción | Mouse | iPhone / pantalla táctil |
| --- | --- | --- |
| Mover a una posición vacía | Arrastrar y soltar | Tocar la computadora y luego la posición |
| Intercambiar | Soltar sobre otra computadora | Tocar una y luego la otra |
| Retirar temporalmente | Seleccionar → «Retirar del mapa» | Igual (también en la barra inferior) |
| Ubicar un equipo sin ubicación | Elegirlo en la lista y tocar la posición | Igual |
| Buscar | Por número de caja o código | Igual |
| Deshacer / Descartar / Cancelar / Guardar | Panel lateral | Barra fija inferior (Guardar, Deshacer, Retirar) |

Las posiciones válidas para la computadora seleccionada se resaltan; las computadoras en uso aparecen bloqueadas. En pantallas táctiles el plano solo bloquea el desplazamiento de la página mientras hay una computadora seleccionada.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `src/lib/mapa.ts` | Geometría del plano y posiciones iniciales |
| `src/app/(portal)/laboratorio/plano.tsx` | Contorno en L, VPS, puerta y área de prácticas |
| `src/app/(portal)/laboratorio/mapa.tsx` | Mapa de uso diario (estados, selección, lista sin ubicación) |
| `src/app/(portal)/laboratorio/editor-distribucion.tsx` | Editor (arrastrar, tocar, deshacer, guardar) |
| `src/lib/distribucion.ts`, `src/lib/distribucion-servidor.ts` | Cálculo y aplicación de la distribución |
| `prisma/migrations/20261205070000_mapa_dinamico_inventario_real` | Tablas, índices, triggers, RLS y plano inicial |
