# Cómo contribuir a LabControl

Las contribuciones las hace el equipo del proyecto (propietario y dos colaboradoras). Como el repositorio es público, los PR de personas externas se revisan con especial cuidado y el CI se ejecuta sin secretos.

## Antes de empezar

1. Prepare su computadora con [docs/INSTALACION_WINDOWS.md](docs/INSTALACION_WINDOWS.md).
2. Lea [AGENTS.md](AGENTS.md), [docs/CONTRATOS.md](docs/CONTRATOS.md) y [docs/EQUIPO.md](docs/EQUIPO.md).
3. Trabaje **solo** en su rama asignada (`feat/inventario-laboratorio` o `feat/accesos-control-uso`).

## Flujo de trabajo

El detalle, con todos los comandos, está en [docs/GUIA_GIT.md](docs/GUIA_GIT.md). En resumen:

1. Tome un Issue con su etiqueta (`colaboradora-1` o `colaboradora-2`), asígneselo y muévalo a *En progreso*.
2. Actualice su rama: `git fetch origin`, `git pull --ff-only`, `git merge origin/develop`.
3. Implemente con commits pequeños en formato Conventional Commits.
4. Ejecute las verificaciones locales (abajo).
5. `git push` y abra un PR **hacia `develop`** con la plantilla completa y `Closes #N`.
6. Pida la revisión de la otra colaboradora; resuelva las observaciones y las conversaciones.
7. Con la aprobación y el CI en verde, fusione con **Create a merge commit**. **No** elimine la rama.
8. Actualice su rama con `develop`.

## Verificaciones locales

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run test:rls
npm.cmd run build
npm.cmd run test:flujo   # con npm.cmd run dev o npm.cmd start en otra terminal
```

## Criterios para aprobar un PR

- Cumple los criterios de aceptación del Issue.
- Autorización en el servidor (y RLS si hay datos nuevos). Validación Zod en el servidor.
- Pruebas nuevas o actualizadas para la lógica nueva.
- Sin duplicar componentes, servicios ni validaciones existentes.
- Identidad visual conservada; interfaz responsiva y en español.
- Sin credenciales, datos reales ni archivos ajenos a la tarea.
- Documentación actualizada cuando cambia un comportamiento o un contrato.

## Archivos compartidos

`prisma/schema.prisma`, las migraciones, `package.json`, `.env.example`, `src/components/**`, `src/lib/db.ts`, `src/lib/env.ts` y la configuración. Cámbielos en PR pequeños, explíquelo en la descripción y espere la aprobación de la otra colaboradora. Los cambios en `.github/`, `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md` y `docs/EQUIPO.md` requieren además el visto bueno del propietario.

## Licencia

El repositorio es público, pero **no** tiene una licencia de software abierta definida. El propietario no ha otorgado permisos de reutilización. No agregue un archivo de licencia.
