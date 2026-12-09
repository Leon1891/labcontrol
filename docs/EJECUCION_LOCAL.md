# Ejecución local de LabControl (esta computadora)

LabControl funciona completo en una computadora con Windows. No usa servicios de pago, no publica nada en Internet y conserva los datos entre reinicios. La misma arquitectura se lleva después al VPS de la universidad ([DESPLIEGUE_VPS.md](DESPLIEGUE_VPS.md)).

## Requisitos (una sola vez)

| Programa | Para qué |
| --- | --- |
| Node.js 20 o superior (LTS) | Ejecutar el servidor |
| Docker Desktop | Base de datos PostgreSQL 17 y buzón local de códigos (Mailpit) |

Para crear los accesos directos del escritorio (no requiere permisos de administrador):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\crear-accesos-directos.ps1
```

## Accesos directos

| Acceso directo | Qué hace |
| --- | --- |
| **LabControl UNAH** | Verifica Node.js y Docker y arranca Docker Desktop si hace falta. Inicia solo los contenedores del proyecto y aplica migraciones pendientes sin borrar datos. Compila únicamente si el código cambió. Inicia el servidor en segundo plano, comprueba `/api/salud` y abre el navegador. Si ya está abierto, solo abre el navegador: no duplica la instancia. |
| **Detener LabControl** | Detiene solo el servidor del sistema (puerto 3000), el de la demostración (3100) y los contenedores `labcontrol-db` y `labcontrol-mail`. Los datos quedan en el volumen `labcontrol_pgdata`. |
| **LabControl - Demostración (datos de prueba)** | Abre en `http://127.0.0.1:3100` un segundo servidor conectado a la base aislada `labcontrol_pruebas`, con datos sintéticos. Todas sus pantallas muestran la franja «Entorno de PRUEBAS». No modifica el inventario real. |

Los registros del lanzador quedan en `.labcontrol\` (excluida de Git): `preparacion.log`, `servidor.log` y `servidor-errores.log`.

| Dirección | Uso |
| --- | --- |
| `http://localhost:3000` | Sistema real |
| `http://<IP-de-esta-PC>:3000` | Sistema real desde teléfonos de la misma red (QR) |
| `http://localhost:8025` | Buzón local con los códigos de acceso |
| `http://127.0.0.1:3100` | Entorno de demostración (datos sintéticos) |

## Administrador

No hay cuentas de demostración en la base real. El administrador se registra con datos reales:

```powershell
npm.cmd run admin:registrar
```

El lanzador lo ofrece automáticamente si todavía no existe ninguno. La pregunta espera 60 segundos y después continúa sin registrarlo. El acceso no usa contraseña: se escribe el correo y el código de 6 dígitos llega al buzón local `http://localhost:8025`.

### Modo presentación (correo personal)

Mientras no se disponga del correo institucional, se puede registrar **una** cuenta de administrador con un correo personal, solo para la presentación:

```powershell
npm.cmd run admin:registrar -- --presentacion
```

- La base de datos la marca (`correo_presentacion`) y solo admite una. La aplicación no puede crearla ni modificarla: solo lo hace este script, en el contexto de mantenimiento.
- El correo exacto se guarda en `ADMIN_CORREO_PRESENTACION` del `.env` local, que nunca se versiona. La pantalla de acceso lo acepta sin mostrarlo en la página.
- Después de la defensa se retira:

```powershell
npm.cmd run admin:registrar -- --retirar-presentacion
```

Ese comando desactiva la cuenta, cierra sus sesiones y vacía la variable. Luego se registra el administrador institucional.

## Acceso por QR desde teléfonos (red local)

1. Conectar la computadora y los teléfonos a la **misma red Wi-Fi**.
2. Iniciar con «LabControl UNAH». La ventana muestra la dirección de red, por ejemplo `http://192.168.1.32:3000`. El QR de **Laboratorio → QR para estudiantes** apunta a esa dirección.
3. Windows debe tener la red como **Privada** y permitir el puerto TCP 3000 solo en ese perfil. Regla verificada en esta computadora: «LabControl dev 3000», TCP 3000, perfil Privado, entrada permitida. Para crearla en otra computadora, desde PowerShell como administrador:

```powershell
New-NetFirewallRule -DisplayName "LabControl UNAH (red privada)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Profile Private -Action Allow
```

No se abren puertos en el router ni se usan túneles públicos: el sistema solo es visible dentro de la red local.

**Sesión por HTTP en la red local.** El lanzador inicia el servidor con `COOKIE_SEGURA=false`, porque los navegadores rechazan las cookies `Secure` en `http://IP-local`. En el VPS, con HTTPS, se deja el valor automático (cookies `Secure`).

### Alternativa: zona con cobertura inalámbrica (hotspot)

Si la red de la universidad aísla los dispositivos entre sí y los teléfonos no llegan a la computadora:

1. En Windows: **Configuración → Red e Internet → Zona con cobertura inalámbrica móvil → Activar**.
2. Conectar los teléfonos a esa red (nombre y contraseña aparecen en la misma pantalla).
3. Detener e iniciar LabControl para que el QR tome la nueva dirección. En Windows suele ser `192.168.137.1`.
4. Si Windows marca esa red como Pública, cambiarla a Privada o crear la regla anterior para ese perfil solo durante la presentación.

## Solución de problemas

| Mensaje | Qué hacer |
| --- | --- |
| «Docker Desktop no está en ejecución» | Abrir Docker Desktop, esperar «Engine running» y repetir. |
| «El puerto 3000 está ocupado por otro programa» | Cerrar ese programa; el lanzador nunca detiene procesos ajenos. |
| «El servidor no respondió» | Revisar `.labcontrol\servidor-errores.log`. |
| El teléfono no abre la página | Confirmar la misma red, el perfil Privado y la regla del puerto 3000, o usar el hotspot. |
| No llega el código | Abrir `http://localhost:8025`: los códigos no salen a Internet. |

## Respaldos

Ver [RESPALDOS.md](RESPALDOS.md): `scripts\respaldar-labcontrol.ps1` y `scripts\restaurar-labcontrol.ps1`.
