# Requerimientos

## Requisitos académicos del Avance 1 (prioridad absoluta)

| ID | Requisito | Estado |
| --- | --- | --- |
| RA-1 | Base de datos creada y funcional | Completado y comprobado |
| RA-2 | Módulo 1: registro de equipos y componentes | Completado y comprobado |
| RA-3 | Módulo 2: captura automática del hardware de la PC | Completado y comprobado |
| RA-4 | Código fuente comprimido en ZIP | Ver entrega |
| RA-5 | Capturas de pantalla del sistema funcionando | Ver entrega |

## Requerimientos funcionales

| ID | Descripción | Estado |
| --- | --- | --- |
| RF-01 | Acceso exclusivo con correo docente `@unah.edu.hn`; rechazo de `@unah.hn` y externos (cliente y servidor) | Completado |
| RF-02 | Verificación por OTP de 6 dígitos antes de emitir el JWT; sin contraseñas ni registro público | Completado |
| RF-03 | Roles ADMINISTRADOR e INGENIERO | Completado |
| RF-04 | Autorizar, revocar (inmediato) y cambiar rol; auditoría de cada acción | Completado |
| RF-05 | Dashboard: totales, disponibles, ocupadas, con falla, en mantenimiento, actividad, acciones rápidas | Completado |
| RF-06 | Mapa interactivo en L con selección de estaciones y estados accesibles | Completado (distribución provisional) |
| RF-07 | Registro de entrada, utilización (una o varias estaciones), liberación y salida | Completado |
| RF-08 | Reporte rápido de fallas; resolución con registro de mantenimiento | Completado |
| RF-09 | Registro, consulta, edición autorizada, búsqueda por código y filtros por estado de equipos | Completado |
| RF-10 | Registro de componentes, asociación, sustitución con historial, validación de duplicados | Completado |
| RF-11 | Diferenciar identificador lógico, código patrimonial, número de serie y número de caja | Completado |
| RF-12 | Script PowerShell/CIM de solo lectura que genera JSON normalizado | Completado |
| RF-13 | Endpoint autenticado con autorización temporal por estación | Completado |
| RF-14 | Conservar capturas y detectar cambios de hardware | Completado |
| RF-15 | Ficha técnica con datos automáticos y manuales diferenciados, iniciar o importar captura | Completado |
| RF-16 | Historial de entradas, utilización, fallas, reparaciones y componentes | Completado |
| RF-17 | QR imprimible sin credenciales | Completado |
| RF-18 | Importación del inventario real (Excel de 19 cajas) | Pendiente (requiere rectificación) |

## Requerimientos no funcionales

| ID | Descripción | Estado |
| --- | --- | --- |
| RNF-01 | Interfaz en español, institucional, minimalista y responsive (prioridad móvil) | Completado |
| RNF-02 | Accesibilidad: estados con texto y símbolo, foco visible, navegación por teclado en el mapa | Completado (sin auditoría formal WCAG) |
| RNF-03 | Fechas en UTC, presentadas en America/Tegucigalpa | Completado |
| RNF-04 | RLS con denegación por defecto y mínimo privilegio | Completado y probado |
| RNF-05 | Sin servicios externos obligatorios de pago; despliegue en VPS propio | Cumplido |
| RNF-06 | Migraciones reproducibles y seed idempotente | Completado |
| RNF-07 | Sin secretos en Git | Cumplido |
