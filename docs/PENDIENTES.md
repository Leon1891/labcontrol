# Funcionalidades pendientes

| Pendiente | Motivo / dependencia |
| --- | --- |
| Logotipo oficial de la UNAH | Debe obtenerse de una fuente institucional con autorización de uso y colocarse en `public/brand/unah-logo.svg` (o `.png`). La interfaz lo muestra automáticamente cuando existe; no se generaron versiones artificiales. |
| Importar el inventario real (Excel de 19 cajas, 21–39) | Contiene rectificaciones pendientes; faltan códigos de monitores y componentes fuera de cajas. Se usan datos sintéticos `DEMO-`. |
| Confirmar la distribución física | Cantidad de computadoras por pared y posiciones definitivas según el dibujo de referencia. Ajustable desde la ficha (coordenadas). |
| Correo real (Brevo o SMTP institucional) | Requiere credenciales autorizadas. El servicio es modular: solo cambian las variables `MAIL_*`. |
| Despliegue en el VPS del laboratorio | Fuera del alcance de este avance. Requiere HTTPS, `APP_URL` y proxy inverso. |
| Captura en las computadoras del laboratorio | Solo se probó en el equipo externo de desarrollo. |
| Presencia física | Un QR fijo no garantiza presencia; evaluar códigos rotativos mostrados en el laboratorio. |
| Limitación de solicitudes distribuida | El límite por IP es en memoria (válido para una instancia). |
| Datos del equipo académico y del docente en el informe | Se dejaron campos para completar; no se inventaron nombres ni números de cuenta. |
| Pruebas automatizadas de interfaz (E2E) | Las pruebas de interfaz de este avance fueron manuales. |
| Edición de componentes existentes y marcado como dañado/retirado desde la interfaz | El modelo lo soporta (`estado`); falta la pantalla. |
