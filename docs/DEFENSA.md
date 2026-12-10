# Guía de defensa — LabControl UNAH

Material para la presentación del 9 de diciembre de 2026: explicaciones técnicas en lenguaje sencillo, guion de demostración en 17 pasos y preguntas probables con su respuesta.

## 1. Antes de entrar al aula (10 minutos)

- [ ] Docker Desktop abierto.
- [ ] Doble clic en **LabControl UNAH** y esperar el navegador.
- [ ] Doble clic en **LabControl - Demostración (datos de prueba)** si se mostrarán el uso y las incidencias con datos.
- [ ] Abrir `http://localhost:8025` en otra pestaña: ahí llegan los códigos de acceso.
- [ ] Probar el QR con un teléfono en la misma red. Si la red aísla dispositivos, activar la zona con cobertura inalámbrica ([EJECUCION_LOCAL.md](EJECUCION_LOCAL.md)).
- [ ] Tener abierta la carpeta **ENTREGA FINAL - LABCONTROL UNAH** y el manual de continuidad (`04 - Manuales`).
- [ ] Comprobar que ningún otro programa use el puerto 3000 (otro servidor Node.js de otro proyecto).

## 2. Explicaciones técnicas en lenguaje sencillo

**¿Qué es LabControl?** Una aplicación web que lleva el control del laboratorio: qué computadoras hay, de qué están hechas, quién las usa, cuáles fallan y cómo se reparan.

**¿Cómo está construida?** En tres capas:

1. Lo que se ve en el navegador o el teléfono.
2. Un servidor hecho con Next.js que recibe las acciones y las valida.
3. Una base de datos PostgreSQL que guarda todo.

Las tres usan TypeScript, así que un solo lenguaje cubre el sistema de punta a punta.

**¿Por qué Docker?** Docker empaqueta la base de datos para que funcione igual en cualquier computadora y en el VPS, sin instalarla a mano.

**¿Cómo se entra sin contraseña?** Se escribe el correo y llega un código de 6 dígitos que vence en 5 minutos. No hay contraseñas que se puedan robar o adivinar. En esta computadora los correos llegan a un buzón local (Mailpit); en el VPS llegarían al correo institucional.

**¿Qué es la seguridad por filas (RLS)?** Es una regla dentro de PostgreSQL. Aunque el programa tuviera un error, la base de datos solo entrega las filas que el usuario tiene derecho a ver. Sin un contexto de usuario válido, la base no devuelve nada. Hay 89 pruebas automáticas que lo comprueban.

**¿Cómo se evitan los datos falsos?** Hay tres capas:

- La base de datos rechaza códigos como «Pendiente» o «Sin código» (restricciones `CHECK`).
- Los datos de demostración solo pueden cargarse en una base cuyo nombre contenga «prueba».
- El script `datos:verificar` revisa 14 controles. En la base final todos dan 0.

**¿Qué significa «Pendiente de registrar» y «Pendiente de verificación»?**

- **Pendiente de registrar:** el Excel no trae el código.
- **Pendiente de verificación:** hay un código, pero parece tener un error de transcripción (por ejemplo, una «O» en lugar de un «0»).

Los dos se ven en Inventario → Pendientes y se corrigen desde ahí. El avance (71,3 %) se recalcula solo.

**¿El inventario pendiente impide usar una computadora?** No. El estado del inventario (códigos) es independiente del estado operativo (si funciona). Una computadora con un cable sin código se puede usar.

**¿Cómo se integraron los monitores?** Se leyó `Monitores.xlsx`, con 19 monitores Dell P2725H. Cada uno se asoció a su equipo: la Caja 21 recibe G-16032 y la Caja 39 recibe G-16014. La importación:

- no sobrescribe datos correctos;
- rechaza códigos repetidos;
- si se ejecuta de nuevo, reporta «19 sin cambios».

**¿Qué pasa si dos personas usan la misma computadora a la vez?** La base de datos lo impide con un índice único: solo puede haber una sesión de uso activa por computadora. Las 12 pruebas de concurrencia lo verifican con conexiones simultáneas.

**¿Cómo se respalda?** `respaldar-labcontrol.ps1` genera un archivo verificado con su huella SHA-256. `restaurar-labcontrol.ps1` lo restaura en una base nueva sin tocar la real. Se probó y la copia quedó idéntica. Durante esa prueba se descubrió que la opción `--no-owner` rompía la seguridad de la copia, y se corrigió el procedimiento.

## 3. Guion de demostración (17 pasos, unos 20 minutos)

Dos ventanas del navegador: el **sistema real** (`http://localhost:3000`, sin datos ficticios) y la **demostración** (`http://127.0.0.1:3100`, base aislada `labcontrol_pruebas`, con la franja «Entorno de PRUEBAS»). Todo lo que requiere datos sintéticos se muestra **solo** en la demostración.

| # | Paso | Dónde | Qué hacer | Qué decir |
| --- | --- | --- | --- | --- |
| 1 | Iniciar desde el escritorio | Escritorio | **Detener LabControl** y luego **LabControl UNAH**. | «Un doble clic: verifica Node y Docker, inicia la base, aplica migraciones, comprueba `/api/salud` y abre el navegador. Si el puerto lo usa otro programa, lo dice y no lo toca.» |
| 2 | Iniciar sesión | Real | Escribir el correo del administrador, copiar el código desde `localhost:8025` e ingresarlo. | «Sin contraseñas: código de 6 dígitos, válido 5 minutos, guardado como HMAC; la sesión se puede revocar.» |
| 3 | Mapa del laboratorio | Real | Abrir **Laboratorio**. | «Plano con 20 posiciones y un área de prácticas separada. Las computadoras reales aparecen en "sin ubicación asignada": su lugar físico aún no se confirmó y no se inventó.» |
| 4 | Inventario real | Real | **Inventario** y la ficha de la **Caja 21**. | «23 equipos (19 de laboratorio y 4 de prácticas), 188 componentes y 21 sillas del Excel institucional.» |
| 5 | Monitores incorporados | Real | **Inventario → Componentes**, buscar `G-160`. | «19 monitores de `Monitores.xlsx` asociados por equipo, no por posición; 23 de 23 equipos tienen monitor con código.» |
| 6 | Campos pendientes | Real | **Inventario → Pendientes**. | «71,3 % confirmado: 17 códigos sin registrar y 37 por verificar. "Pendiente" es una etiqueta de la interfaz; la base impide guardarlo como código.» |
| 7 | Cómo completarlos | Real | Abrir **Editar** en un componente pendiente y mostrar el formulario **sin guardar** (o guardar solo un dato leído en la etiqueta física). | «Valida duplicados, registra quién y cuándo en la auditoría y el indicador se recalcula desde la base.» |
| 8 | Reubicación de equipos | Demostración | **Laboratorio → Editar distribución**: arrastrar o intercambiar y **Guardar**. | «El equipo conserva su identidad e historial; dos equipos nunca comparten posición; si otro administrador guardó antes, avisa en lugar de sobrescribir.» |
| 9 | Control de utilización | Demostración | **Registrar entrada** → seleccionar computadoras → **Usar** → **Liberar**; luego **Historial** y **Reportes**. | «La hora la fija el servidor; la duración se calcula; la base impide dos usos abiertos en la misma computadora.» |
| 10 | Registro de incidentes | Demostración | **Reportar falla** y en **Incidencias** llevarla a **En proceso** y **Resuelta**. | «Línea de tiempo completa, responsable, solución y mantenimiento registrado.» |
| 11 | Roles y permisos | Demostración | Entrar como ingeniero de la demostración y mostrar que no ve **Administración** ni la edición del inventario. | «Se aplican en el servidor y en PostgreSQL con RLS: aunque alguien manipule el navegador, la base lo rechaza.» |
| 12 | Acceso mediante QR | Real | **Laboratorio → QR para estudiantes** y escanearlo con un teléfono en la misma red. | «Red local, sin abrir puertos a Internet ni túneles. Si la red aísla dispositivos, se usa la zona con cobertura del equipo.» |
| 13 | Por qué en local | — | Mostrar Docker Desktop con `labcontrol-db` y `labcontrol-mail`. | «El VPS universitario aún no está disponible. Local permite usarlo ya, sin servicios de pago y con los datos persistentes en un volumen.» |
| 14 | Migración futura al VPS | Carpeta `06` | Abrir la guía del VPS. | «Mismo código y misma base: respaldo → restauración → Nginx con HTTPS → SMTP institucional. No hay que reconstruir.» |
| 15 | Carpeta de entrega | Escritorio | Abrir **ENTREGA FINAL - LABCONTROL UNAH** y su **00 - LEER PRIMERO**. | «Código de la versión 1.1.0, respaldo verificado, inventarios, pruebas, manuales y los originales entregados al ingeniero.» |
| 16 | Manual de continuidad | Carpeta `04` | Abrir el PDF del manual: índice y capítulos 5, 9 y 17. | «20 capítulos basados en el código real: instalación desde cero, administración, Git, pruebas, respaldos y VPS.» |
| 17 | Continuidad estudiantil | Manual, capítulos 11, 16 y 17 | Mostrar ramas, trabajo pendiente priorizado y el protocolo de transferencia. | «El próximo grupo clona, instala con un script, trabaja en ramas con PR y CI, y cada período deja una versión etiquetada y un respaldo.» |

**Nota sobre el paso 8.** Si antes de la presentación se ubicaron las computadoras reales según su posición física comprobada, la reubicación puede mostrarse en el sistema real. Si no, se hace en la demostración, para no registrar una ubicación falsa.

**Nota sobre los pasos 9 a 11.** La base real no tiene usos ni incidencias y no se inventan. Por eso se muestran en el entorno de demostración, claramente identificado.

## 4. Preguntas probables y respuestas

**¿Por qué no usaron una plataforma en la nube?** El requisito era funcionar en el laboratorio sin costos ni exposición a Internet. La arquitectura es la misma que se instalará en el VPS de la universidad.

**¿Qué pasa si se va la luz?** Los datos están en PostgreSQL, en un volumen persistente. Se probó apagar todo e iniciar de nuevo: los conteos fueron idénticos (23 equipos, 188 componentes).

**¿Cómo saben que no hay datos inventados?** El script `datos:verificar` revisa 14 controles: usuarios, usos, incidencias y equipos de demostración, códigos con la palabra «pendiente», componentes sin procedencia, entre otros. En la base final todos dan 0. Cada equipo indica la hoja y la fila del Excel de donde salió.

**¿Por qué el mapa no tiene las computadoras ubicadas?** Porque su posición física debe confirmarse en el laboratorio. Ubicarlas sin verificar sería inventar un dato. El administrador las coloca desde «Editar distribución» en un par de minutos.

**¿Qué falta para llegar al 100 % del inventario?**

- Revisar físicamente 37 códigos dudosos.
- Registrar 17 que no están en el Excel.

La lista con la observación de cada uno está en `03 - Documentación`.

**¿Por qué entra con un correo personal?** Es una cuenta de presentación, temporal y única, marcada en la base de datos, mientras se obtiene el correo institucional. Se retira con un comando (`admin:registrar -- --retirar-presentacion`).

**¿Cómo se protegen los datos de los estudiantes?** Solo se guarda el correo institucional. No hay contraseñas, y los registros solo los ven el personal autorizado y el propio estudiante. Las reglas RLS lo garantizan en la base de datos.

**¿Cómo trabajaron en equipo?**

- Cada integrante trabajó en su rama.
- Los aportes se revisaron mediante Pull Requests en GitHub y se integraron con merge commit, conservando la autoría.
- La integración continua (GitHub Actions) ejecuta las pruebas en cada cambio.

**¿Qué pruebas hicieron?** Todas se ejecutaron el 8 de diciembre y las salidas están en `05 - Pruebas y evidencias`:

| Tipo de prueba | Resultado |
| --- | --- |
| Unitarias | 135 |
| Seguridad RLS | 89 |
| Flujo HTTP | 39 |
| Escenarios de negocio | 19, más 1 manual en teléfono |
| Concurrencia | 12 |
| Compilación de producción | correcta |
| Persistencia y reinicio | correcta |
| Restauración del respaldo | correcta |

**¿Qué harían con más tiempo?**

- Carga del Excel desde la interfaz web.
- Pruebas automatizadas de interfaz en navegador.
- Captura automática del hardware de las 23 computadoras.
- Instalación en el VPS con HTTPS.
