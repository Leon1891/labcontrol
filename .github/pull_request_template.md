## Qué cambia

<!-- Resumen breve. Una idea por PR. -->

Closes #

## Tipo
- [ ] feat · [ ] fix · [ ] test · [ ] docs · [ ] refactor · [ ] chore/ci

## Módulo y archivos
- Rama de origen: `feat/...` → **develop**
- ¿Toca archivos compartidos o de la otra colaboradora? (ver docs/CONTRATOS.md §2) [ ] No · [ ] Sí: <!-- cuáles y por qué -->
- ¿Cambia el esquema o las migraciones? [ ] No · [ ] Sí (revisión de la Colaboradora 1 obligatoria)
- ¿Agrega dependencias? [ ] No · [ ] Sí: <!-- cuál y justificación -->
- ¿Agrega variables de entorno? [ ] No · [ ] Sí (están en `.env.example` y en `src/lib/env.ts`)

## Cómo probarlo
1.
2.

## Verificaciones locales
- [ ] `npm.cmd run typecheck`
- [ ] `npm.cmd run lint`
- [ ] `npm.cmd test`
- [ ] `npm.cmd run test:rls`
- [ ] `npm.cmd run test:flujo` (con el servidor en marcha)
- [ ] `npm.cmd run build`
- [ ] Probado en teléfono / tableta / PC (si hay interfaz)

## Evidencias
<!-- Capturas SIN datos personales ni patrimoniales reales; salida de las pruebas. -->

## Seguridad
- [ ] Sin `.env`, credenciales, tokens, Excel institucional, respaldos ni datos reales
- [ ] La autorización se valida en el servidor (exigir*/requerir*) y, si aplica, en RLS
- [ ] Las fechas se generan en el servidor

## Revisión
- [ ] Solicité la revisión de la otra colaboradora
- [ ] Merge con **Create a merge commit**, sin eliminar la rama
