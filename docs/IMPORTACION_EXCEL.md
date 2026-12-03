# Importación del inventario desde Excel

**Responsable:** Colaboradora 1 (Issues INV-02, INV-05, INV-06, INV-12).

> **El Excel definitivo todavía no existe.** El propietario lo entregará **personalmente** a la Colaboradora 1. Mientras tanto se trabaja con archivos **sintéticos**. La falta del archivo real **no** detiene el desarrollo.
>
> El repositorio es **público**: el Excel institucional, sus copias, exportaciones CSV y capturas de pantalla con datos reales **nunca** se suben a GitHub. Guárdelos en `datos-privados/` (ignorado por Git) o fuera del proyecto.

## Archivos sintéticos de desarrollo

| Archivo | Propósito |
| --- | --- |
| `docs/recursos/inventario-sintetico.xlsx` | Inventario válido: 19 estaciones (`EST-21` a `EST-39`, cajas 21–39) y sus componentes, con códigos `DEMO-…` |
| `docs/recursos/inventario-sintetico-con-errores.xlsx` | Mismo formato con errores sembrados a propósito, documentados en la hoja `LEEME`, para probar el validador |

Los códigos `DEMO-` **no** son patrimoniales ni corresponden a ningún equipo real. No se deben inventar códigos con formato institucional.

## Formato provisional (contrato hasta recibir el Excel real)

### Hoja `Estaciones`

| Columna | Obligatoria | Tipo / regla | Campo destino |
| --- | :-: | --- | --- |
| `numero_caja` | ✅ | Entero > 0 | `estaciones.numero_caja` |
| `codigo_estacion` | ✅ | `EST-<n>`, mayúsculas, único en el archivo | `estaciones.codigo` (clave natural) |
| `nombre` | ✅ | Texto ≤ 120 | `estaciones.nombre` |
| `codigo_patrimonial` | — | Texto ≤ 60, único en el archivo y en la BD | `estaciones.codigo_patrimonial` |
| `numero_serie` | — | Texto ≤ 120 | `estaciones.numero_serie` |
| `fabricante` | — | Texto ≤ 120 | `estaciones.fabricante` |
| `modelo` | — | Texto ≤ 120 | `estaciones.modelo` |
| `estado` | — | `OPERATIVA` · `FALLA` · `MANTENIMIENTO` · `BAJA` (por defecto `OPERATIVA`) | `estaciones.estado` |
| `ubicacion` | — | Texto ≤ 40 | `estaciones.ubicacion_mapa` |
| `notas` | — | Texto ≤ 1000 | `estaciones.notas` |

### Hoja `Componentes`

| Columna | Obligatoria | Tipo / regla | Campo destino |
| --- | :-: | --- | --- |
| `codigo_estacion` | — | Debe existir en `Estaciones` o en la BD. Vacío = componente sin asignar (fuera de cajas) | `asignaciones_componentes` |
| `tipo` | ✅ | `CPU` · `MONITOR` · `TECLADO` · `MOUSE` · `CABLE_ALIMENTACION` · `CABLE_ADICIONAL` · `ACCESORIO` · `OTRO`, o un alias | `componentes.tipo` |
| `codigo_patrimonial` | ⚠️ | Único. Si falta, la fila se importa **solo** con `numero_serie` y se marca como advertencia | `componentes.codigo_patrimonial` (clave natural) |
| `numero_serie` | — | Texto ≤ 120 | `componentes.numero_serie` |
| `marca` | — | Texto ≤ 80 | `componentes.marca` |
| `modelo` | — | Texto ≤ 120 | `componentes.modelo` |
| `descripcion` | — | Texto ≤ 300 | `componentes.descripcion` |
| `estado` | — | `OPERATIVO` · `DANADO` · `RETIRADO` (por defecto `OPERATIVO`) | `componentes.estado` |

**Alias de tipo** (sin crear entidades nuevas): `computadora`, `gabinete`, `case`, `torre` → `CPU`; `pantalla` → `MONITOR`; `ratón`, `raton` → `MOUSE`; `cable de poder`, `cable de corriente` → `CABLE_ALIMENTACION`; `cable vga`, `cable hdmi`, `cable de red` → `CABLE_ADICIONAL`. Las mayúsculas, tildes y espacios se normalizan.

Toda la correspondencia entre columnas y campos vive en **un único archivo** (`src/lib/importacion/columnas.ts`), para adaptarla al Excel real sin tocar la lógica.

## Validaciones

| Código | Severidad | Regla |
| --- | --- | --- |
| `HOJA_FALTANTE` | Error | Falta la hoja `Estaciones` o `Componentes` |
| `COLUMNA_FALTANTE` | Error | Falta una columna obligatoria |
| `CAMPO_OBLIGATORIO` | Error | Celda obligatoria vacía |
| `FORMATO_INVALIDO` | Error | Tipo o patrón incorrecto (por ejemplo `numero_caja` = "abc") |
| `VALOR_NO_PERMITIDO` | Error | Estado o tipo desconocido (sin alias) |
| `DUPLICADO_ARCHIVO` | Error | Código repetido dentro del archivo |
| `DUPLICADO_BD` | Info | Ya existe en la BD: se trata como **actualización** si hay diferencias |
| `CONFLICTO_PATRIMONIAL` | Error | El código patrimonial existe en la BD asociado a **otra** entidad |
| `ESTACION_INEXISTENTE` | Error | El componente apunta a una estación que no existe |
| `COMPONENTE_YA_ASIGNADO` | Advertencia | El componente está asignado a otra estación: cambiarlo implica una sustitución |
| `SIN_CODIGO_PATRIMONIAL` | Advertencia | Componente identificable solo por la serie |
| `ARCHIVO_YA_IMPORTADO` | Advertencia | El hash SHA-256 coincide con un lote anterior |

## Flujo

```
Subir .xlsx ─► Leer (servidor, exceljs) ─► Normalizar ─► Validar ─► Vista previa
                                                                   │
            Informe de errores (CSV) ◄─────────────────────────────┤
                                                                   ▼
                              Confirmar (admin) ─► Transacción única: upsert + asignaciones + lote + auditoría
```

1. **Subir:** solo administradores; tamaño máximo `IMPORTACION_MAX_MB`; solo `.xlsx`. El archivo se procesa en memoria y **no** se guarda en el servidor.
2. **Vista previa:** totales de nuevas, actualizadas, sin cambios, errores y advertencias; diferencias campo por campo en las actualizaciones.
3. **Informe de errores:** CSV descargable con hoja, fila, columna, código y mensaje.
4. **Confirmar:** solo se importan las filas válidas, y nunca hay errores bloqueantes a medias (todo o nada por lote). Las actualizaciones de campos existentes requieren marcar "aplicar actualizaciones".
5. **Idempotencia:** upsert por clave natural (`codigo` de estación, `codigo_patrimonial` de componente). Volver a importar el mismo archivo produce "sin cambios".
6. **Trazabilidad y recuperación:** cada lote guarda el hash, el usuario, la fecha y los totales (`importaciones`), además del detalle por fila (`importaciones_filas`). Si algo falla, la transacción se revierte completa. Antes de importar en un entorno real se hace un respaldo (`docs/RESPALDOS.md`).

## Cuando llegue el Excel definitivo (INV-12)

1. Guardarlo en `datos-privados/` y comprobar con `git status` que **no** aparece.
2. Comparar su estructura con este contrato y anotar las diferencias (en el Issue, **sin** pegar datos reales).
3. Ajustar `columnas.ts` y los alias; agregar pruebas con un archivo sintético que imite la estructura nueva.
4. Vista previa en la base de datos **local**; enviar las discrepancias al propietario.
5. Importar en el entorno autorizado solo con la aprobación del propietario, previo respaldo.
6. Verificar los totales por tipo y la correspondencia entre estaciones y componentes.
