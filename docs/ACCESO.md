# Guía de acceso a LabControl

Esta guía explica cómo iniciar el sistema en la computadora de desarrollo y cómo entrar.

## 1. Iniciar el sistema

### Opción A: doble clic (recomendada)

1. Abra **Docker Desktop** y espere a que indique que está en ejecución.
2. En la carpeta **LabControl_Documentos** del escritorio, haga doble clic en **Iniciar LabControl.cmd**.
3. Se abrirá una ventana negra que prepara la base de datos e inicia el servidor. **No la cierre** mientras use el sistema.
4. El navegador se abrirá solo en dos pestañas:
   - **LabControl**: <http://localhost:3000>
   - **Buzón de pruebas**: <http://localhost:8025> (aquí llegan los códigos de acceso)

### Opción B: manual (PowerShell)

```powershell
cd C:\LabControl
npm.cmd run db:up
npm.cmd run build
npm.cmd start
```

Luego abra <http://localhost:3000>.

> En esta computadora PowerShell bloquea `npm`. Use siempre `npm.cmd`.

## 2. Entrar al sistema

LabControl **no usa contraseñas**. Se entra con un correo institucional docente y un código de 6 dígitos.

1. En <http://localhost:3000>, escriba uno de los correos de demostración:

   | Correo | Rol | Puede |
   | --- | --- | --- |
   | `jefatura.demo@unah.edu.hn` | Administrador | Todo: registrar equipos y componentes, capturar hardware, autorizar usuarios, auditoría |
   | `ingeniero.demo@unah.edu.hn` | Ingeniero | Consultar, usar computadoras, registrar entrada y salida, reportar fallas |

2. Pulse **Enviar código**.
3. Abra el buzón de pruebas <http://localhost:8025>. Verá el correo **“[Desarrollo] Tu código de acceso a LabControl”**; el código de 6 dígitos está dentro del mensaje (no en el asunto, para que no se vea en las notificaciones).
4. Copie los 6 dígitos, vuelva a LabControl, escríbalos y pulse **Verificar y entrar**.

Reglas del código:

- Vence en **5 minutos** y sirve **una sola vez**.
- Admite **5 intentos**; después hay que pedir otro.
- Solo se puede pedir un código nuevo cada **60 segundos**.
- En esta pantalla solo se aceptan correos **@unah.edu.hn** (personal). Los estudiantes (@unah.hn) entran por el QR del laboratorio: vea [ACCESO_ESTUDIANTES.md](ACCESO_ESTUDIANTES.md).
- Si el correo no está autorizado, el sistema muestra el mismo mensaje pero **no envía** ningún código.

> En desarrollo los correos **no salen a Internet**: se quedan en el buzón local de pruebas. El envío real (Brevo o SMTP institucional) se configurará al instalar el sistema en el laboratorio.

## 3. Qué hacer dentro del sistema

| Sección | Para qué sirve |
| --- | --- |
| **Inicio** | Resumen: computadoras disponibles, ocupadas, con falla y en mantenimiento; actividad reciente |
| **Laboratorio** | Mapa: registrar entrada, tocar una o varias computadoras y pulsar **Usar**, liberar, registrar salida, reportar fallas |
| **Inventario** | Buscar por código, filtrar por estado, abrir la ficha técnica, registrar equipos y componentes |
| **Historial** | Entradas y salidas, uso (con filtros y exportación CSV), fallas, reparaciones y cambios de componentes |
| **Reportes** | Horas de uso por estación, día, franja horaria y rol; exportación CSV |
| **Administración** | (Solo administrador) Autorizar correos, cambiar roles, revocar accesos, auditoría y QR |

### Autorizar a un nuevo docente

1. Entre como administrador → **Administración**.
2. Escriba el correo `nombre@unah.edu.hn`, el nombre completo y el rol → **Autorizar**.
3. El docente ya puede entrar con su correo (en desarrollo, su código llega al buzón local).

### Capturar el hardware de una computadora

1. Como administrador: **Inventario** → abra la estación → **Iniciar captura**.
2. Copie el comando que aparece.
3. En **la computadora que desea inventariar**, abra PowerShell en la carpeta donde esté `capturar-hardware.ps1` y pegue el comando.
4. Recargue la ficha técnica: verá los datos marcados como **Automático**.

La autorización dura 30 minutos y sirve una sola vez.

## 4. Entrar desde un teléfono (opcional)

El teléfono debe estar en la **misma red Wi‑Fi** que la computadora. Abra `http://<IP de la computadora>:3000`. Si no abre, Windows puede estar bloqueando el puerto 3000 en el firewall. Permitirlo es una decisión del usuario y no se hizo automáticamente.

## 5. Detener el sistema

1. Cierre la ventana negra del servidor (o pulse **Ctrl + C** en ella).
2. Opcional, para apagar la base de datos: `cd C:\LabControl` y luego `npm.cmd run db:down`.

Los datos **no se pierden** al detener: quedan guardados en el volumen de Docker `labcontrol_pgdata`.

## 6. Problemas frecuentes

| Problema | Solución |
| --- | --- |
| “Docker no está en ejecución” | Abra Docker Desktop y espere a que termine de iniciar |
| No llega el código | Revise <http://localhost:8025>; espere 60 s antes de pedir otro |
| “Código inválido o vencido” | Pida un código nuevo; use siempre el más reciente |
| Me devuelve a la pantalla de acceso | La sesión venció (12 h) o el acceso fue revocado: entre de nuevo |
| El puerto 3000 está en uso | El sistema ya está abierto: vaya a <http://localhost:3000> |
| `npm` no se reconoce o está bloqueado | Use `npm.cmd` |
