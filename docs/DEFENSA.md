# Guía de defensa — LabControl UNAH

Material para la presentación del 9 de diciembre de 2026: explicaciones técnicas en lenguaje sencillo, guion de demostración en 12 pasos y preguntas probables con su respuesta.

## 1. Antes de entrar al aula (10 minutos)

- [ ] Docker Desktop abierto.
- [ ] Doble clic en **LabControl UNAH** y esperar el navegador.
- [ ] Doble clic en **LabControl - Demostración (datos de prueba)** si se mostrarán el uso y las incidencias con datos.
- [ ] Abrir `http://localhost:8025` en otra pestaña: ahí llegan los códigos de acceso.
- [ ] Probar el QR con un teléfono en la misma red. Si la red aísla dispositivos, activar la zona con cobertura inalámbrica ([EJECUCION_LOCAL.md](EJECUCION_LOCAL.md)).
- [ ] Tener abierta la presentación (`04 - Presentación y defensa`).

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

## 3. Guion de demostración (12 pasos, unos 12 minutos)

| # | Paso | Qué hacer | Qué decir |
| --- | --- | --- | --- |
| 1 | Inicio con el acceso directo | Ejecutar **Detener LabControl** y luego **LabControl UNAH**. | «Un doble clic: verifica requisitos, inicia la base de datos, comprueba que el servidor responda y abre el navegador. En unos 60 segundos está listo.» |
| 2 | Iniciar sesión como administrador | Escribir el correo, copiar el código desde `localhost:8025` e ingresarlo. | «No hay contraseñas. El código vence en 5 minutos y la sesión se puede revocar.» |
| 3 | Mapa | Abrir **Laboratorio**. | «El plano en L muestra el estado de cada computadora en vivo. Las computadoras reales aparecen en "sin ubicación asignada" hasta confirmar su lugar físico.» |
| 4 | Inventario real | Abrir **Inventario** y la ficha de la **Caja 21**. | «23 equipos y 188 componentes importados del Excel institucional, con procedencia de cada dato.» |
| 5 | Monitores integrados | **Inventario → Componentes**, buscar `G-160`. | «19 monitores Dell asociados por equipo, sin adivinar ningún código.» |
| 6 | Cómo se completan los pendientes | Abrir **Inventario → Pendientes** y, en un componente, **Verificar o corregir**. Mostrar el formulario sin guardar, o guardar solo un dato verificado físicamente. | «El avance real es 71,3 %. Lo que falta se muestra, no se rellena. Al guardar se registra quién y cuándo, y el indicador se actualiza.» |
| 7 | Reubicación | **Laboratorio → Editar distribución**: arrastrar un equipo a una posición y guardar. | «El equipo conserva su identidad; el movimiento queda en su historial. No se permiten dos equipos en el mismo lugar.» Ver la nota de abajo. |
| 8 | Registro de uso | En la **demostración** (`127.0.0.1:3100`): registrar entrada, seleccionar computadoras, usar y liberar. | «Hora de entrada, salida y duración. La base impide dos sesiones activas en la misma computadora.» |
| 9 | Incidencias | En la demostración: **Reportar falla** sobre una computadora y luego **Incidencias** para cambiar el estado hasta «Resuelta». | «Ciclo completo: reporte, seguimiento, mantenimiento y retorno a operación.» |
| 10 | Permisos | En la demostración, entrar como `ingeniero.demo@unah.edu.hn` y mostrar que no aparece **Administración** ni la edición del inventario. | «Los roles se aplican en la interfaz, en el servidor y en la base de datos.» |
| 11 | Acceso por QR | **Laboratorio → QR para estudiantes** y escanearlo con un teléfono en la misma red. | «Funciona en la red local, sin publicar nada en Internet. Si la red aísla dispositivos, se usa la zona con cobertura del equipo.» |
| 12 | Instalación futura en el VPS | Mostrar la diapositiva del VPS y la carpeta `06`. | «El código y la base son los mismos; cambian el dominio, HTTPS y el correo institucional.» |

**Nota sobre el paso 7.** Si antes de la defensa se ubicaron las computadoras reales según su posición física, la reubicación se muestra en el sistema real. Si no, se hace en la demostración, para no registrar una ubicación que no corresponde a la realidad.

**Nota sobre los pasos 8 a 10.** La base real todavía no tiene usos ni incidencias, y no se inventan. Por eso se muestran en el entorno de demostración, que lleva la franja «Entorno de PRUEBAS».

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
