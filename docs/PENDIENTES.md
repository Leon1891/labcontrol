# Funcionalidades pendientes

Actualizado: 5 de diciembre de 2026.

| Pendiente | Motivo / dependencia |
| --- | --- |
| Ubicar en el plano las 19 cajas y los 4 equipos de prácticas reales | Requiere verificar físicamente dónde está cada equipo. Se hace desde «Editar distribución»; no se inventaron ubicaciones. Mientras tanto el plano muestra las estaciones de demostración. |
| Verificación física del inventario | 32 componentes pendientes (19 monitores sin código, números de parte DP/N, celdas vacías) y 50 advertencias de posibles confusiones de caracteres o prefijos incompletos. Ver el informe de importación (privado). |
| Retirar del sistema los datos de demostración | Cuando el plano real esté completo, retirar del mapa EST-21…EST-40 (sintéticas) y, si se desea, marcarlas como baja. |
| Logotipo oficial de la UNAH | Debe obtenerse de una fuente institucional autorizada (`public/brand/unah-logo.svg`). El logotipo de la carrera ya está incorporado. |
| Correo real (Brevo o SMTP institucional) | Requiere credenciales autorizadas; solo cambian las variables `MAIL_*`. |
| Despliegue en el VPS del laboratorio | Preparado y documentado (`DESPLIEGUE_VPS.md`), **no** ejecutado: requiere servidor, dominio, HTTPS y autorización. |
| Importación desde la interfaz web | Hoy la importación es por línea de comandos (vista previa + aplicar). Una pantalla de carga sería una mejora, no un requisito. |
| Pruebas E2E automatizadas en navegador | Las pruebas de interfaz (escritorio y teléfono) se hicieron en el navegador; los escenarios de negocio sí están automatizados (`test:escenarios`). |
| Limitación de solicitudes distribuida | El límite por IP es en memoria (válido para una instancia). |
| Captura de hardware en las computadoras reales | Solo se probó en el equipo externo de desarrollo. |
