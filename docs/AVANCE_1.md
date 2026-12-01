# Avance 1 — LabControl

## Cumplimiento de requisitos académicos

| Requisito | Clasificación | Evidencia |
| --- | --- | --- |
| Base de datos creada y funcional | **Completado y comprobado** | PostgreSQL 17 en Docker, 14 tablas de negocio, 4 migraciones, seed idempotente, RLS 28/28. `Evidencias/12_base_de_datos.png`, `14_pruebas_rls.png` |
| Módulo 1: registro de equipos y componentes | **Completado y comprobado** | Alta de `EST-40` y `DEMO-CAB-40-1`, rechazo de duplicados, búsqueda y filtros. `04_*`, `05_*`, `06_*`, `09_*` |
| Módulo 2: captura automática del hardware | **Completado y comprobado** | Ejecución real del script en el equipo externo de pruebas, recepción por API, persistencia y ficha técnica. `13_ejecucion_powershell.png`, `08_ficha_tecnica_captura_automatica.png` |
| Código fuente en ZIP | Preparado | `LabControl_Codigo_Fuente.zip` |
| Capturas de pantalla del sistema funcionando | Preparado | Carpeta `Evidencias/` |

## Funcionalidades complementarias ya implementadas

Acceso OTP con dominio docente, JWT y sesiones revocables; mapa interactivo; entradas, uso y salida; reporte y resolución de fallas; historial; administración de usuarios, roles y auditoría; QR imprimible.

## Datos utilizados

- Estaciones `EST-21` a `EST-39` y componentes `DEMO-*`: **sintéticos**, marcados como “Demostración”.
- `EST-40` y `DEMO-CAB-40-1`: registrados desde la interfaz durante las pruebas (también sintéticos).
- `EXT-PRUEBA-01`: computadora de desarrollo usada para la captura real. **No pertenece al laboratorio.** Sus números de serie se muestran enmascarados y su JSON no se incluye en Git ni en el ZIP.

## Cómo reproducir la demostración

Ver [README.md](../README.md#instalación). Credenciales: no existen contraseñas; los códigos OTP llegan al buzón local <http://localhost:8025>.
