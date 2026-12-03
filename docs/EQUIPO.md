# Organización del equipo, ramas y protecciones

## Equipo

| Rol | Persona | Responsabilidad |
| --- | --- | --- |
| Propietario y líder técnico | Propietario del repositorio (`Leon1891`) | Excel corregido, decisiones importantes, revisión de la versión integrada, aprobación de `develop → main`, coordinación del despliegue |
| Colaboradora 1 | *Se asigna al entregar el paquete* | Inventario, base de datos, importación de Excel, incidentes, respaldos. Custodia del esquema |
| Colaboradora 2 | *Se asigna al entregar el paquete* | Autenticación, roles, QR, mapa, control de utilización, historial y reportes de uso |

Cuentas de GitHub con acceso al repositorio: `Dinora965` (escritura, invitación aceptada) y `lizzy2811` (invitación **pendiente** de aceptar). La asignación de cada cuenta a Colaboradora 1 o 2 la decide el propietario. Mientras tanto, los Issues usan las etiquetas `colaboradora-1` y `colaboradora-2`.

## Ramas

```
main                         versiones estables (solo mediante PR desde develop, con aprobación del propietario)
 └── develop                 integración colaborativa
      ├── feat/inventario-laboratorio   Colaboradora 1 (larga duración, NO se elimina)
      └── feat/accesos-control-uso      Colaboradora 2 (larga duración, NO se elimina)
```

Las tres ramas parten del mismo commit de `develop`, que incluye esta preparación.

Para tareas cortas y aisladas se pueden crear ramas temporales desde la rama asignada (`fix/…`). Se fusionan en la rama asignada o directamente en `develop` mediante PR, y luego se eliminan.

## Estrategia de merge

- **PR rama asignada → `develop`:** *Create a merge commit*. Es la única opción habilitada en el repositorio. Con ramas de larga duración, el squash y el rebase reescriben los commits ya integrados y provocan conflictos repetidos en el siguiente PR. El merge commit conserva el historial coherente.
- **Actualizar la rama asignada con `develop`:** `git merge origin/develop` (nunca `rebase` sobre commits ya publicados).
- **`develop → main`:** merge commit, aprobado por el propietario.
- La eliminación automática de ramas tras el merge está **desactivada**.

## Protecciones configuradas en GitHub (lo que GitHub impone)

Se configuraron como **rulesets** del repositorio (Settings → Rules → Rulesets), disponibles sin costo en repositorios públicos.

| Regla | `main` | `develop` | `feat/inventario-laboratorio`, `feat/accesos-control-uso` |
| --- | :-: | :-: | :-: |
| Solo cambios mediante Pull Request | ✅ | ✅ | — |
| Aprobaciones requeridas | 1, **del propietario** (CODEOWNERS) | 1, de otra persona | — |
| Revisión del propietario del código | ✅ | — | — |
| Aprobaciones anuladas si llegan commits nuevos | ✅ | ✅ | — |
| Conversaciones resueltas antes del merge | ✅ | ✅ | — |
| Verificación `verificar` (GitHub Actions) satisfactoria | ✅ | ✅ | — |
| Bloquear force push | ✅ | ✅ | ✅ |
| Bloquear eliminación | ✅ | ✅ | ✅ |
| Excepción (bypass) | Administrador del repositorio, solo mediante PR | Administrador del repositorio, solo mediante PR | Ninguna |

**Autonomía:** una colaboradora puede fusionar su PR en `develop` con la aprobación de la **otra** colaboradora (o del propietario) y el CI en verde. GitHub no permite aprobar un PR propio, así que la revisión cruzada es obligatoria y no depende del propietario.

> Mientras `lizzy2811` no acepte la invitación, solo `Dinora965` y el propietario pueden aprobar. Los PR de `Dinora965` necesitarán la aprobación del propietario hasta entonces.

## Normas internas (no las impone GitHub; las cumple el equipo)

1. No trabajar ni hacer commits directamente en `main` ni en `develop`.
2. No fusionar el propio PR sin la revisión de la otra colaboradora (GitHub lo impide en `develop`; en ramas temporales es norma).
3. No integrar funcionalidades incompletas en `develop`. Si una parte está a medias, se oculta (sin enlace en la navegación) y se indica en el PR.
4. Revisar el PR de la compañera en **48 horas hábiles** como máximo. Si no es posible, avisarlo en el PR.
5. Respetar la matriz de responsabilidades de [CONTRATOS.md](CONTRATOS.md#2-estructura-de-carpetas-y-propietarios). Para modificar un archivo ajeno o compartido: comentar en el Issue o PR de la compañera, o abrir un Issue con la etiqueta `contrato`.
6. No subir el Excel institucional, `.env`, respaldos, capturas con números de serie ni datos personales.
7. No usar la cuenta del propietario ni compartir tokens o contraseñas.
8. Cada colaboradora usa su propia base de datos local (Docker). Nunca la de producción.
9. No crear el merge final `develop → main`: se abre el PR y se notifica al propietario.

## CODEOWNERS

`.github/CODEOWNERS` asigna `@Leon1891` como propietario del código de todo el repositorio. Solo `main` exige su revisión. En `develop` se exige una aprobación de cualquier persona con escritura (la otra colaboradora). Así el propietario aprueba las versiones estables sin bloquear la integración diaria.

## Seguimiento

- **Fuente principal:** GitHub Issues, con etiquetas por módulo, prioridad y colaboradora. Cada PR cierra sus Issues con `Closes #N`.
- **Tablero:** GitHub Projects con las columnas *Pendiente · En progreso · En revisión · En pruebas · Bloqueado · Terminado*. Ver [PLAN_TRABAJO.md](PLAN_TRABAJO.md#tablero) para crearlo.
- **Complementario:** el Excel `Seguimiento_Proyecto.xlsx` del paquete de entrega.
