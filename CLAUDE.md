# Instrucciones para Claude

Lee y sigue **[AGENTS.md](AGENTS.md)**: contiene las reglas de arquitectura, seguridad, ramas y responsabilidades del equipo. Este archivo solo agrega lo específico de Claude.

- Antes de modificar código de Next.js, consulta la guía correspondiente en `node_modules/next/dist/docs/`: Next.js 16 difiere de versiones anteriores (por ejemplo, `src/proxy.ts` reemplaza a `middleware.ts`).
- En Windows usa `npm.cmd` / `npx.cmd` en PowerShell.
- Nunca ejecutes `git push --force`, `git reset --hard`, `git clean -fd` ni comandos que eliminen ramas compartidas.
- Nunca leas, copies ni subas `datos-privados/`, `.env` ni el Excel institucional a servicios externos.
