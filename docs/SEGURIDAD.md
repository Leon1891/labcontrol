# Seguridad

## Acceso institucional

- **Dominio permitido: exactamente `@unah.edu.hn`** (personal docente y administrativo). Se rechazan `@unah.hn` (estudiantes), subdominios y dominios externos.
- Validación en tres capas: formulario (cliente), Zod en el servidor y restricción `CHECK` en `usuarios.correo`.
- Normalización (Unicode NFKC, recorte de espacios, minúsculas) antes de almacenar; `correo` es único, lo que evita duplicados.
- No existe registro público: solo el administrador autoriza correos. Autorizaciones, revocaciones y cambios de rol quedan en `auditoria`.
- El formulario responde lo mismo para correos autorizados y no autorizados.
- Solo dos roles: `ADMINISTRADOR` e `INGENIERO`.

## OTP y sesiones

| Parámetro | Valor |
| --- | --- |
| Longitud | 6 dígitos (`crypto.randomInt`) |
| Vigencia | 5 minutos, un solo uso |
| Intentos | 5 por código; al agotarse, el código se invalida |
| Reenvío | mínimo 60 s; máximo 5 códigos por correo cada 15 min |
| Límite por IP | 20 solicitudes y 30 verificaciones cada 15 min (memoria, una instancia) |
| Almacenamiento | HMAC-SHA256 con secreto del servidor, ligado al id del código; comparación en tiempo constante |
| JWT de acceso | HS256 (jose), 15 min, cookie `lc_acceso` |
| Sesión de renovación | fila en `sesiones_auth` (12 h) + cookie `lc_sesion` |
| Cookies | HttpOnly, SameSite=Lax, Secure en producción, nunca en `localStorage` |
| Revocación | inmediata: cada petición consulta la sesión y el estado del usuario |

No se implementa criptografía propia: se usan `node:crypto` y `jose`.

**CSRF**: las Server Actions de Next.js verifican el origen; las cookies son SameSite=Lax; `/api/capturas` usa `Bearer` sin cookies; `/api/auth/renovar` valida el destino para evitar redirecciones abiertas.

**QR**: contiene solo la URL de `/acceso`. No incluye credenciales ni concede acceso. Un QR fijo **no** garantiza presencia física; esa limitación se documenta como pendiente.

## Base de datos y RLS

Roles:

| Rol | Uso | Atributos |
| --- | --- | --- |
| `labcontrol_root` | Superusuario del contenedor (solo administración del servidor) | SUPERUSER |
| `labcontrol_migrator` | Propietario del esquema, migraciones y seed | sin SUPERUSER, sin BYPASSRLS |
| `labcontrol_app` | Ejecución de la aplicación | sin SUPERUSER, sin BYPASSRLS, sin DDL, sin acceso a `_prisma_migrations` |
| `labcontrol_rls` | Solo dueño de `lc.rol_actual()` | NOLOGIN, BYPASSRLS, `SELECT (id, rol, activo)` en `usuarios` |

Principios aplicados:

- RLS **habilitado y forzado** (`FORCE ROW LEVEL SECURITY`) en las 14 tablas de negocio: el propietario también queda sujeto a las políticas y solo opera datos declarando el contexto `mantenimiento` (seed).
- **Denegación por defecto**: sin contexto, ninguna fila es visible.
- El contexto (`lc.usuario_id` o `lc.contexto = 'sistema'`) se fija con `set_config(..., true)` dentro de cada transacción (`conContexto`). Se descarta al terminar la transacción y no se transfiere entre peticiones del pool (comprobado).
- El rol **no** se recibe del cliente ni del JWT: `lc.rol_actual()` lo lee de `usuarios` y devuelve `NULL` si el acceso fue revocado.
- Contexto `sistema`: solo para operaciones previas a la autenticación (OTP) y para el endpoint de capturas con token; tiene permisos acotados por política.
- Mínimo privilegio: la aplicación no tiene `DELETE` sobre auditoría, capturas, usuarios ni sesiones.

Resumen de políticas:

| Tabla | Ingeniero | Administrador | Sistema |
| --- | --- | --- | --- |
| usuarios | solo su fila (lectura) | todo (sin borrar) | lectura (login) |
| codigos_otp | — | — | todo |
| sesiones_auth | las suyas | todas | crear/actualizar |
| estaciones, componentes, asignaciones, laboratorios, mantenimientos | lectura | lectura y escritura | estaciones: lectura |
| capturas_hardware | lectura | lectura e inserción | lectura e inserción |
| tokens_captura | — | crear/leer | leer y marcar usado |
| sesiones_laboratorio | las suyas | todas | — |
| sesiones_uso | las suyas + ocupaciones activas | todas | — |
| incidencias | leer; crear a su nombre | gestionar | — |
| auditoria | insertar a su nombre | leer e insertar | insertar |

Nota: con RLS, `INSERT … RETURNING` exige que la fila insertada sea legible. Por eso la auditoría y las capturas en contexto sistema se insertan sin `RETURNING`.

## Captura de hardware

- Script de solo lectura; no modifica registro, BIOS, controladores, servicios ni configuración.
- No recopila contraseñas, claves de producto, usuarios, direcciones IP/MAC ni documentos.
- Sin secretos permanentes: la autorización se pasa como parámetro, dura 30 minutos, es de un solo uso y está ligada a una estación.
- Los números de serie se muestran **enmascarados** en la interfaz. Para el equipo externo de pruebas también se oculta el nombre del equipo.
- Los JSON locales se guardan en `capturas/`, excluida de Git y del ZIP.

## Cabeceras HTTP

`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy` restrictiva, sin `X-Powered-By`.

## Secretos

`.env` generado con secretos aleatorios (`scripts/configurar-entorno.ps1`) y excluido de Git. El repositorio solo contiene `.env.example`.

## QR de estudiantes (ACC-03 y ACC-04)

- El QR **solo abre** el flujo `/registro`; **no autentica**. Para tener sesión, el estudiante siempre verifica su correo estudiantil con un código de un solo uso (el mismo mecanismo OTP del personal).
- El QR de estudiantes se **proyecta** desde `/qr/pantalla` (solo personal) y **cambia cada `QR_VENTANA_SEGUNDOS`** (60 s por defecto). El token es `HMAC-SHA256(QR_SECRETO, ventana)`, se compara en tiempo constante y el servidor acepta la ventana actual y la anterior.
- El QR impreso (`/qr`) es solo para el **personal** y lleva a `/acceso`.
- Restricción opcional por red: con `CONFIAR_PROXY=true` y `LAB_REDES_PERMITIDAS` (CIDR IPv4), el registro solo se acepta desde esas redes.

**Limitaciones conocidas (aceptadas):**

1. Una **foto del QR enviada a otra persona** sigue funcionando mientras su ventana esté vigente (hasta 2 minutos con la configuración por defecto).
2. La **red no es una prueba fiable de presencia**: el Wi-Fi del laboratorio puede alcanzar pasillos o aulas vecinas, y sin proxy de confianza la IP no se puede verificar (por eso la restricción solo se aplica con `CONFIAR_PROXY=true`).
3. Una vez verificado, el estudiante conserva su sesión hasta 4 horas aunque salga del laboratorio.
4. Cambiar `QR_SECRETO` invalida de inmediato los QR proyectados (la pantalla se actualiza sola).

Estas medidas **reducen** los registros desde fuera del laboratorio, pero no los hacen imposibles; la supervisión docente (ACC-05) sigue siendo necesaria.

## Control de uso, historial y exportaciones (ACC-05 a ACC-09)

- Las reglas de uso por rol se validan en la base de datos (trigger y políticas RLS), no solo en la interfaz.
- Un estudiante solo ve sus propios usos y entradas; no ve nombres de otras personas.
- Las exportaciones CSV exigen sesión de personal (401 sin sesión, 403 para estudiantes), no se guardan en caché (`Cache-Control: private, no-store`) y neutralizan celdas que empiezan con `=`, `+`, `-`, `@`, tabulador o retorno para evitar inyección de fórmulas en Excel.
- `Content-Security-Policy` restringe scripts, estilos, imágenes y formularios al propio sitio y prohíbe incrustar la aplicación en otros sitios (`frame-ancestors 'none'`).
- Con `CONFIAR_PROXY=true` la IP se toma solo de la **última** entrada de `X-Forwarded-For` (la que agrega Nginx); nunca de `X-Real-IP` ni de entradas que envía el cliente.

## Mejoras de la revisión del PR #34

- **Cuenta del estudiante:** se crea solo al verificar el primer código. Antes de eso el código se guarda con el correo (`codigos_otp.correo`, CHECK `codigos_otp_titular` y `codigos_otp_correo_estudiantil`), así que escanear el QR y escribir correos ajenos no crea cuentas.
- **Dominios fijos en la base de datos:** `DOMINIOS_DOCENTES` y `DOMINIOS_ESTUDIANTES` controlan la aplicación, pero los CHECK `usuarios_correo_segun_rol` y `codigos_otp_correo_estudiantil` tienen los dominios escritos. Cambiar los dominios exige, además del `.env`, **una migración nueva** que actualice esos CHECK (las migraciones aplicadas no se editan). Es una segunda línea de defensa intencional.
- **`CONFIAR_PROXY` en el VPS:** detrás de Nginx debe ser `true`. Con `false` la aplicación no puede distinguir clientes: todas las solicitudes comparten el mismo límite (20 códigos por ventana para todo el laboratorio) y `LAB_REDES_PERMITIDAS` no se aplica.