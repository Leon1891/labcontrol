# Funcionalidades pendientes

Actualizado: 8 de diciembre de 2026 (entrega final).

## Pendientes del inventario real (requieren verificación física)

| Pendiente | Situación |
| --- | --- |
| Verificar 37 códigos «Pendiente de verificación» | Posibles confusiones de caracteres (O/0, I/1, S/5) o prefijos incompletos detectados al importar. Se corrigen desde **Inventario → Pendientes**. |
| Registrar 17 códigos «Pendiente de registrar» | El Excel no trae su código (3 CPU, 2 teclados, 5 mouse, 7 cables de poder, incluidos los 4 cables de poder de los equipos de prácticas). |
| Ubicar en el plano las 23 computadoras reales | Su posición física debe confirmarse. Se hace desde **Laboratorio → Editar distribución**; no se inventaron ubicaciones. El registro de uso requiere que la computadora esté ubicada. |
| Silla F-42659 | En la base anterior figuraba dañada por un cambio hecho con una cuenta de demostración durante pruebas. Se conservó el valor del Excel (buena). Verificar. |

La lista detallada, con números de serie, se entrega en privado y no se versiona: el repositorio es público.

## Pendientes de la institución

| Pendiente | Motivo / dependencia |
| --- | --- |
| Administrador institucional | Hoy existe una cuenta de presentación temporal. Al obtener el correo institucional: `npm run admin:registrar` y luego `-- --retirar-presentacion`. |
| Dominios institucionales definitivos | `DOMINIOS_DOCENTES` y `DOMINIOS_ESTUDIANTES` están pendientes de confirmar. Si cambian, se actualiza el CHECK `usuarios_correo_segun_rol` con una migración. |
| Correo real (SMTP institucional) | Requiere credenciales autorizadas; solo cambian las variables `MAIL_*`. |
| Despliegue en el VPS del laboratorio | Preparado y documentado (`DESPLIEGUE_VPS.md`), **no** ejecutado: requiere servidor, dominio, HTTPS y autorización. |
| Logotipo oficial de la UNAH | Debe obtenerse de una fuente institucional autorizada (`public/brand/unah-logo.svg`). El logotipo de la carrera ya está incorporado. |

## Mejoras técnicas sugeridas

| Mejora | Nota |
| --- | --- |
| Importación desde la interfaz web | Hoy es por línea de comandos (vista previa + aplicar). |
| Pruebas E2E automatizadas en navegador | La interfaz se verificó en navegador (escritorio y 375 px); los escenarios de negocio sí están automatizados. |
| Limitación de solicitudes distribuida | El límite por IP es en memoria (válido para una instancia). |
| Captura de hardware en las computadoras reales | Solo se probó en el equipo de desarrollo. |
| Regla de firewall de Node.js en perfil Público | Windows creó al instalar Node.js reglas que permiten `node.exe` en redes públicas. Se recomienda desactivarlas y dejar solo la regla del puerto 3000 en perfil Privado. No se modificó porque es una configuración del sistema del usuario. |

## Resuelto en la entrega final

- Retiro de todos los datos de demostración de la base real. La base anterior se conserva aparte como `labcontrol_anterior_20261208`.
- Integración de los 19 monitores (`Monitores.xlsx`) por equipo, de forma idempotente.
- Estados «Pendiente de registrar» y «Pendiente de verificación», con panel, filtros, edición y auditoría.
- Lanzador, detención y demostración con accesos directos; acceso por red local y QR.
- Respaldo y restauración verificados; se corrigió el procedimiento de restauración (`--no-owner`).
- Integración de las ramas de ambas colaboradoras conservando su autoría.
