# LEER PRIMERO — LabControl UNAH

**Versión 1.1.0 · 9 de diciembre de 2026**

LabControl es el sistema web de inventario, mapa y control de utilización del laboratorio de Ingeniería en Sistemas de la UNAH Campus Comayagua. Fue desarrollado en la asignatura Arquitectura de Computadoras para que lo **continúen** los estudiantes de los próximos períodos.

## Situación en una página

| Tema | Estado |
| --- | --- |
| Software | Funciones previstas implementadas y probadas (avance estimado 95 %). |
| Inventario real | 23 equipos, 188 componentes y 21 sillas. **71,3 %** de los componentes confirmados: faltan 17 códigos sin registrar y 37 por verificar. |
| Monitores | 23 de 23 equipos con monitor y código (19 de `Monitores.xlsx`). |
| Mapa | 24 posiciones. Las computadoras reales aún **no están ubicadas**: primero hay que confirmar su lugar en el aula. |
| Datos ficticios en la base real | Ninguno. Los datos sintéticos existen solo en la base de pruebas aislada. |
| Ejecución | Local en Windows con Docker. El VPS está documentado y pendiente de autorización. |

## Orden de lectura recomendado

1. **Este documento.**
2. **Manual de Continuidad**, capítulos 1 y 2: qué es el proyecto y cómo se construyó.
3. **Manual, capítulos 4 y 5**: requisitos e instalación desde cero. Hágalo en su computadora.
4. **Manual, capítulos 9 y 10**: cómo se administra el inventario y el laboratorio.
5. **Manual, capítulos 3, 6, 7 y 8**: tecnologías, estructura del código, arquitectura y base de datos.
6. **Manual, capítulos 11, 12 y 15**: Git, pruebas y cómo desarrollar.
7. **Manual, capítulos 13 y 14**: respaldos y despliegue en el VPS.
8. **Manual, capítulos 16, 17 y 20**: trabajo pendiente, protocolo de transferencia y responsabilidad institucional.
9. **Guía de demostración** (`docs/DEFENSA.md`) para presentar el sistema.
10. Capítulos 18 y 19 (problemas frecuentes y glosario) como consulta.

## Primeros pasos para el nuevo responsable

1. Pida acceso al repositorio <https://github.com/Leon1891/labcontrol> (capítulo 11).
2. Instale con `scripts\preparar-entorno.ps1` (capítulo 5).
3. Restaure el respaldo autorizado de la carpeta de entrega (capítulo 13).
4. Registre su correo institucional como administrador (capítulo 10.3).
5. Ejecute las pruebas (capítulo 12) y confirme que todo esté en verde.
6. Empiece por la prioridad alta del capítulo 16: ubicar las computadoras y completar los códigos pendientes **leyendo las etiquetas físicas**.

## Reglas que no se negocian

- No inventar códigos de inventario: lo desconocido queda **pendiente**.
- No probar sobre la base real: use `labcontrol_pruebas`.
- No subir a GitHub el Excel institucional, respaldos, `.env` ni datos personales: el repositorio es público.
- No usar `git push --force` ni borrar el historial.
- No abrir puertos a Internet ni usar túneles públicos.

## Dónde está cada cosa

| Necesito… | Vaya a… |
| --- | --- |
| Instalar | Manual, capítulo 5 · `README.md` |
| Iniciar o detener | Accesos directos **LabControl UNAH** / **Detener LabControl** (capítulo 10.1) |
| Completar el inventario | **Inventario → Pendientes** (capítulo 9) |
| Respaldar o restaurar | `scripts\respaldar-labcontrol.ps1` / `restaurar-labcontrol.ps1` (capítulo 13) |
| Publicar en el VPS | `docs/DESPLIEGUE_VPS.md` (capítulo 14) |
| Saber qué falta | `ROADMAP.md`, `docs/PENDIENTES.md` (capítulo 16) |
| Resolver un error | Manual, capítulo 18 |
