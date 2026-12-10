# Hoja de ruta — LabControl UNAH

Estado al 9 de diciembre de 2026 (versión 1.1.0). Las propuestas de las secciones «media» y «baja» son **ideas**: no existen en el sistema. Detalle en el [Manual, capítulo 16](docs/MANUAL_CONTINUIDAD.md#capítulo-16-trabajo-pendiente-para-próximos-períodos).

## Prioridad alta (sin código nuevo o con infraestructura institucional)

| # | Tarea | Requiere | Cómo |
| --- | --- | --- | --- |
| 1 | Ubicar las 23 computadoras reales en el mapa | Confirmar en el aula dónde está cada caja | **Laboratorio → Editar distribución**. Habilita el registro de uso. |
| 2 | Completar 17 códigos sin registrar y verificar 37 dudosos | Leer las etiquetas físicas | **Inventario → Pendientes**. Nunca inventar códigos. |
| 3 | Administrador institucional | Correo institucional de la jefatura o del encargado | `npm run admin:registrar` y luego `-- --retirar-presentacion` |
| 4 | Despliegue en el VPS universitario | Servidor, dominio, HTTPS, SMTP y autorización | [docs/DESPLIEGUE_VPS.md](docs/DESPLIEGUE_VPS.md) |
| 5 | Respaldos periódicos con copia fuera de la computadora | Ubicación autorizada | [docs/RESPALDOS.md](docs/RESPALDOS.md) |
| 6 | Transferir el repositorio a una organización institucional de GitHub | Autorización de la universidad y del propietario | Manual, capítulo 20 |

## Prioridad media (desarrollo)

- Importación del Excel desde la interfaz web.
- Pruebas de extremo a extremo en el navegador (por ejemplo, con Playwright) dentro del CI.
- Captura de hardware ejecutada en las computadoras reales.
- Limpieza automática de los equipos `ESC-…` en la base de pruebas.
- Limitación de solicitudes compartida si se usa más de una instancia.

## Prioridad baja (propuestas de expansión)

- Inventario de otros laboratorios (el modelo ya admite varios).
- Reservas por horario de clase.
- Notificación por correo al resolver una incidencia.
- Estadísticas por período académico.
- Etiquetas imprimibles con QR por equipo.
- Modo oscuro.

## Cómo proponer cambios

Abra un Issue con la propuesta, discútala con el equipo y trabájela en una rama `feat/…` con PR hacia `develop` ([CONTRIBUTING.md](CONTRIBUTING.md)). Al terminar, actualice este archivo y el [CHANGELOG.md](CHANGELOG.md).
