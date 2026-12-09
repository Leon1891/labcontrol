# Guía de Git y GitHub para el equipo

Guía práctica para trabajar en LabControl sin perder trabajo ni pisar el de la compañera. Todos los comandos son para **PowerShell** y se ejecutan dentro de la carpeta del proyecto.

| Concepto | Valor |
| --- | --- |
| Repositorio | <https://github.com/Leon1891/labcontrol> |
| Rama de integración | `develop` |
| Rama estable | `main` (solo el propietario aprueba) |
| Colaboradora 1 | `feat/inventario-laboratorio` |
| Colaboradora 2 | `feat/accesos-control-uso` |

## 1. Primera vez

```powershell
git clone https://github.com/Leon1891/labcontrol.git
cd labcontrol
git switch feat/inventario-laboratorio     # Colaboradora 1
git switch feat/accesos-control-uso        # Colaboradora 2
```

`git switch <rama>` crea la rama local a partir de `origin/<rama>` y configura el seguimiento remoto. Si su versión de Git es antigua y no lo hace solo:

```powershell
git switch -c feat/inventario-laboratorio --track origin/feat/inventario-laboratorio
```

## 2. Antes de empezar cada sesión de trabajo

```powershell
git status
```

Interprete el resultado:
- `On branch feat/...`: confirma que está en **su** rama. Si dice `develop` o `main`, cámbiese con `git switch <su-rama>`.
- `nothing to commit, working tree clean`: puede continuar.
- `Changes not staged` / `Untracked files`: hay cambios sin guardar. Haga un commit (sección 3) o guárdelos temporalmente con `git stash push -m "descripcion"` y recupérelos después con `git stash pop`.

```powershell
git fetch origin
```

Descarga las novedades de GitHub **sin modificar** sus archivos.

```powershell
git pull --ff-only
```

Trae los commits nuevos de **su** rama remota (por ejemplo, si trabajó desde otra computadora). `--ff-only` se niega a mezclar si hay divergencia, en lugar de hacerlo a ciegas. Si falla, vea la sección 7.

```powershell
git merge origin/develop
```

Incorpora a su rama lo que la compañera ya integró en `develop`. Hágalo **al menos al inicio de cada sesión** y siempre antes de abrir un PR: los conflictos pequeños y frecuentes son mucho más fáciles que uno grande al final.

- `Already up to date.`: no había nada nuevo.
- `Merge made by the 'ort' strategy.`: se creó un commit de merge. Publíquelo con `git push`.
- `CONFLICT`: vea la sección 6.

Después de un merge que trae migraciones o dependencias nuevas:

```powershell
npm.cmd ci
npm.cmd run db:migrate
```

## 3. Guardar cambios (commit)

```powershell
git status
git diff                       # revise qué cambió
git add src/app/(portal)/inventario/componentes/page.tsx src/lib/consultas/inventario.ts
git status                     # confirme que solo está lo que corresponde
git commit -m "feat(inventario): agregar filtros por tipo y estado de componentes"
git push
```

- **Agregue archivos específicos.** Evite `git add .` y `git add -A`: pueden colar archivos ajenos a la tarea o sensibles.
- **Nunca** agregue `.env`, el Excel institucional, `datos-privados/`, respaldos (`.sql`, `.dump`), capturas de hardware (`capturas/`) ni `node_modules/`. El `.gitignore` los bloquea, pero revise siempre `git status`.
- Si agregó algo por error antes del commit: `git restore --staged <archivo>`.
- Haga commits pequeños y coherentes: una idea por commit.

### Conventional Commits (en español)

```
<tipo>(<ámbito>): <descripción en minúsculas e infinitivo>
```

| Tipo | Uso |
| --- | --- |
| `feat` | Funcionalidad nueva |
| `fix` | Corrección de error |
| `test` | Pruebas |
| `docs` | Documentación |
| `refactor` | Cambio interno sin alterar el comportamiento |
| `chore` | Configuración, dependencias |
| `ci` | GitHub Actions |

Ámbitos frecuentes: `inventario`, `importacion`, `incidencias`, `db`, `accesos`, `qr`, `mapa`, `uso`, `historial`, `reportes`, `seguridad`.

```
feat(inventario): implementar registro de componentes
feat(accesos): implementar verificacion institucional
feat(mapa): conectar disponibilidad con base de datos
fix(inventario): corregir deteccion de duplicados
test(accesos): validar asignaciones simultaneas
docs: actualizar guia de instalacion
```

Para cerrar un Issue automáticamente al fusionar, mencione su número **en el PR**: `Closes #12`.

## 4. Flujo obligatorio de cada tarea (hasta `develop`)

1. **Seleccionar una tarea** en GitHub Issues (etiqueta `colaboradora-1` o `colaboradora-2`), asignársela y moverla a *En progreso*.
2. **Actualizar su rama:** `git switch <su-rama>`, `git fetch origin`, `git pull --ff-only`, `git merge origin/develop`.
3. **Implementar** respetando [CONTRATOS.md](CONTRATOS.md) y la matriz de archivos.
4. **Probar:** `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run test:rls` y, con el servidor en marcha, `npm.cmd run test:flujo`. Para terminar, `npm.cmd run build`.
5. **Revisar los archivos modificados:** `git status` y `git diff`.
6. **Hacer commits** con Conventional Commits.
7. **Subir:** `git push`.
8. **Crear el Pull Request hacia `develop`.** En GitHub, *Compare & pull request*, con **base: `develop`** ← compare: su rama. Desde la terminal:

   ```powershell
   gh pr create --base develop --head feat/inventario-laboratorio --fill
   ```

9. **Describir los cambios** con la plantilla (se carga sola): qué, por qué, cómo probar e Issues relacionados.
10. **Adjuntar evidencias:** capturas (sin datos reales) y resultados de las pruebas.
11. **Solicitar revisión** a la otra colaboradora (*Reviewers*).
12. **Resolver las observaciones:** nuevos commits en la misma rama y `git push`; el PR se actualiza solo. Marque cada conversación como *Resolved*.
13. **Verificar que GitHub Actions pase** (check `verificar` en verde).
14. **Hacer el merge** con *Create a merge commit* (la única opción habilitada). **No** elimine su rama (*Delete branch*): es de larga duración.
15. **Actualizar de nuevo su rama:** `git fetch origin` y `git merge origin/develop`, y luego `git push`.

No hace falta esperar al propietario: basta la aprobación de la compañera y el CI en verde.

### Cómo revisar el PR de la compañera

- Lea la descripción y el Issue. Revise *Files changed*: ¿toca archivos de su módulo o compartidos sin avisar?
- Pruébelo localmente si es posible:

  ```powershell
  gh pr checkout <número>
  ```

  Al terminar, vuelva a su rama con `git switch <su-rama>`.
- Comente línea por línea. Termine con *Approve* o *Request changes*.
- Busque: credenciales, datos reales, autorización faltante en el servidor, falta de pruebas, duplicación de componentes, servicios o validaciones, y cambios visuales que rompan la identidad gráfica.

## 5. Estrategia de merge

- **Su rama → `develop`:** merge commit (preserva el historial y evita conflictos repetidos en ramas de larga duración).
- **`develop` → su rama:** `git merge origin/develop`. **Nunca** `git rebase` sobre commits ya publicados.
- **`develop` → `main`:** PR abierto por el equipo y aprobado **solo** por el propietario.

## 6. Resolver conflictos

Cuando `git merge origin/develop` informa `CONFLICT (content): Merge conflict in <archivo>`:

1. `git status` lista los archivos en conflicto (*both modified*).
2. Ábralos en VS Code. Verá marcas como estas:

   ```
   <<<<<<< HEAD
   su versión
   =======
   versión de develop
   >>>>>>> origin/develop
   ```

   Use *Accept Current*, *Accept Incoming*, *Accept Both* o edite a mano para que el resultado conserve **los dos** trabajos.
3. **Migraciones de Prisma en conflicto:** no mezcle archivos SQL. Siga [CONTRATOS.md §3](CONTRATOS.md#3-base-de-datos-y-migraciones-estrategia-única).
4. **`package-lock.json` en conflicto:** acepte la versión de `develop`, ejecute `npm.cmd install` (vuelve a agregar sus dependencias) y luego `git add package-lock.json`.
5. Ejecute las pruebas.
6. Finalice el merge:

   ```powershell
   git add <archivos-resueltos>
   git commit          # usa el mensaje de merge propuesto
   git push
   ```

Si se confunde y quiere empezar el merge de nuevo (sin perder sus commits): `git merge --abort`.

Si el conflicto afecta código de la compañera y no está segura, **pregúntele** en el PR antes de decidir.

## 7. Situaciones frecuentes

| Situación | Qué hacer |
| --- | --- |
| `git pull --ff-only` falla: *Not possible to fast-forward* | Su rama local y la remota tienen commits distintos. Ejecute `git fetch origin` y `git merge origin/<su-rama>`, resuelva y luego `git push`. |
| `git push` rechazado: *fetch first* | Hay commits remotos que usted no tiene: siga la fila anterior. **Nunca** use `--force`. |
| `git push` rechazado: *protected branch* | Está en `develop` o `main`. Si hizo commits ahí por error: `git switch -c fix/rescate`, `git push -u origin fix/rescate`, y abra un PR o pida ayuda. |
| Hizo commits en la rama equivocada (sin publicar) | Pida ayuda en el Issue antes de mover commits. |
| Quiere descartar cambios **no guardados** de un archivo | `git restore <archivo>` (irreversible para ese archivo; revise antes con `git diff`). |
| Quiere deshacer un commit **ya publicado** | `git revert <hash>`: crea un commit inverso, sin reescribir el historial. |
| Subió por error un archivo sensible | **No** intente borrarlo del historial usted misma. Avise de inmediato al propietario (ver `SECURITY.md`). |

**Comandos prohibidos** en este proyecto, salvo autorización expresa del propietario: `git push --force`, `git push -f`, `git reset --hard` sobre commits publicados, `git clean -fd`, `git rebase` sobre ramas compartidas y eliminar `develop`, `main` o las ramas de las colaboradoras.

## 8. Integración final hacia `main`

Cuando ambas terminen sus módulos:

1. Integrar todo en `develop` (PR revisados).
2. Ejecutar la suite completa y las pruebas manuales en teléfono y PC.
3. Corregir errores.
4. Actualizar la documentación (README con el estado real).
5. Validar `Checklist_Entrega_Final.md`.
6. Crear el PR `develop → main`:

   ```powershell
   gh pr create --base main --head develop --title "Entrega estable: ..." --body "..."
   ```

7. Notificar al propietario que está listo para revisión. **No** fusionarlo: el propietario aprueba y fusiona.
