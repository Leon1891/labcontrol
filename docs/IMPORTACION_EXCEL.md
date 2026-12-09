# Importación del inventario desde Excel

> El repositorio es **público**: el Excel institucional, sus copias, los informes de importación, las exportaciones CSV y las capturas con datos reales **nunca** se suben a GitHub. Se guardan en `datos-privados/` (ignorado por Git) o fuera del proyecto. Las pruebas públicas usan libros **sintéticos** generados en memoria (`tests/utilidades/xlsx-sintetico.ts`).

## Uso

```powershell
npm.cmd run inventario:importar -- "C:\ruta\Inventario.xlsx"            # vista previa: no modifica nada
npm.cmd run inventario:importar -- "C:\ruta\Inventario.xlsx" --aplicar  # importa (idempotente)
```

- Usa `MIGRATION_DATABASE_URL` en contexto `mantenimiento` y registra la importación a nombre de `ADMIN_CORREO_INICIAL`.
- Escribe un informe en `datos-privados/informes/` (hallazgos, cambios aplicados, hoja de verificación).
- Con errores, **no importa nada**. Las advertencias no bloquean: se informan para revisión física.
- El lector `.xlsx` es propio (`src/lib/importacion/xlsx.ts`, ZIP + XML sin dependencias nuevas) con límites de tamaño (20 MB comprimido, 80 MB descomprimido).

## Formato esperado

| Hoja | Obligatoria | Encabezados |
| --- | :-: | --- |
| `Inventario ordenado` | ✅ | `N° caja`, `Código de caja`, `CPU`, `Teclado`, `Mouse`, `Cable 1`–`Cable 4`, `Cable de poder`, `Monitor`, `Observaciones`, `Fila origen` |
| `Equipos de prácticas` | — | `ID LabControl` (`PR-01`…), `Equipo original`, `CPU`, `Monitor`, `Teclado`, `Mouse`, `Categoría`, `Área en mapa`, `Cables y poder`, `Observaciones` |
| `Sillas` | — | `N° original`, `Código de silla`, `Fila origen` |
| `Verificación` | — | Se conserva en el informe como lista de verificación física |
| `Origen` | — | Trazabilidad: se cuenta, no se importa como registros |

Los encabezados se comparan sin distinguir mayúsculas, espacios ni variantes de «N°».

## Reglas (no se corrige ni se inventa nada)

| Situación | Tratamiento |
| --- | --- |
| Código de caja | Equipo `CAJA-<n>` (categoría LABORATORIO); su código de inventario es el de la caja |
| CPU con el mismo código que la caja | Legítimo: no genera advertencia |
| Código institucional (`X-12345`, `INV. X - 12345`) | `codigo_patrimonial`, tal como está escrito |
| `DP/N …` | `numero_parte`; el componente queda **pendiente** (falta el código individual) |
| Otro texto | `numero_serie`, exacto |
| Celda obligatoria vacía (CPU, teclado, mouse, poder, monitor) | Componente **pendiente** con nota (no implica ausencia) |
| Cables 1–4 vacíos | No se crean (la cantidad de cables es variable) |
| Posible confusión O/0, I/1, S/5… | Advertencia; se conserva el valor |
| Prefijo posiblemente incompleto (p. ej. `0ABCD` frente a `00ABCD`) | Advertencia; se conserva el valor |
| Espacios o guiones irregulares | Advertencia; se conserva el valor |
| N° de caja vacío o repetido, código de caja duplicado | **Error**: la fila no se importa |
| Código completo repetido entre hojas | Advertencia con las ubicaciones |

## Idempotencia

Cada registro tiene una clave estable: el código del equipo (`CAJA-21`, `PR-01`) y `clave_importacion` en componentes (`inv:<equipo>:<ranura>`) y mobiliario. Una segunda importación no duplica nada y **solo completa campos vacíos**: si un dato se corrigió desde la interfaz (p. ej. el código de un monitor), la reimportación no lo revierte y lo informa como conflicto si difiere. Cada ejecución queda en `importaciones_inventario` (archivo, SHA-256, resumen) y en la auditoría (`INVENTARIO_IMPORTADO`).

## Ubicación

Los equipos importados quedan **sin ubicación asignada**. Se colocan en el plano desde «Editar distribución» después de verificar físicamente dónde está cada uno (ver `MAPA_DINAMICO.md`).

## Archivos

| Archivo | Contenido |
| --- | --- |
| `src/lib/importacion/xlsx.ts` | Lector .xlsx |
| `src/lib/importacion/inventario.ts` | Análisis y hallazgos (sin acceso a la BD) |
| `src/lib/importacion/aplicar.ts` | Aplicación idempotente en una transacción |
| `src/lib/importacion/informe.ts` | Informe Markdown |
| `scripts/importar-inventario.ts` | CLI |
| `tests/unit/importacion-inventario.test.ts` | Pruebas con libro sintético |
