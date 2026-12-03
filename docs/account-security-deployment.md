# Seguridad de cuentas: configuración y despliegue autorizado

No ejecutar el despliegue hasta la autorización del propietario. La PR no activa por sí sola el correo ni cambia el VPS.

## Comportamiento y compatibilidad

- V102 añade `email_verified_at` (NULL para todos los usuarios existentes), `session_version` (0) y `account_tokens`. No modifica usuarios, roles, contraseñas, números de socio, membresías ni contenido existente. Se aplica después de V101; no se reescriben migraciones históricas.
- Las cuentas sin verificar, incluidos administradores y colaboradores, mantienen acceso. El perfil muestra su estado y permite reenviar el enlace. El registro emite bienvenida y verificación.
- Tokens aleatorios de 256 bits, solo SHA-256 en PostgreSQL, separados por finalidad. Verificación: 24 horas. Recuperación: 30 minutos. Uso único con transacción y bloqueo del usuario, también ante peticiones simultáneas. Reenviar sustituye el token anterior; máximo 1/minuto y 5/hora por cuenta y finalidad, persistido en PostgreSQL.
- Recuperación pública con respuesta genérica y procesamiento asíncrono para no revelar cuentas por contenido o tiempo de búsqueda/SMTP. Si existen correos históricos duplicados ignorando mayúsculas, no se elige arbitrariamente una cuenta: requieren corrección administrativa.
- Restablecer la contraseña incrementa la versión de sesión. Todos los JWT anteriores quedan inválidos; los nuevos inicios de sesión funcionan. Los JWT actuales sin versión siguen válidos con versión 0 hasta caducar o restablecer la contraseña. Recuperar la contraseña no marca el correo como verificado.
- Los enlaces llevan el token en el fragmento (`#token=`), que no llega a los logs HTTP. El frontend lo retira de la barra y exige confirmación por POST: abrir un enlace o un escáner de correo no lo consume.
- Los cuatro endpoints de seguridad tienen límite de 5 peticiones/minuto por IP. El límite por IP es local a la instancia API; si se escala a varias réplicas, aplicar además un límite compartido en el proxy. No exponer la API directamente: los encabezados reenviados solo deben llegar desde el proxy de confianza.
- Nuevas rutas/eventos respetan las preferencias existentes, desactivadas por defecto. Confirmaciones de alta, inscripción/baja y cambios/cancelaciones de actividades en las que ya se participa son transaccionales y no dependen de preferencias promocionales. Las campañas de merchandising no se modifican ni activan.
- Se conserva el envío asíncrono después del commit. No es una cola duradera: un reinicio o fallo SMTP puede perder un envío; los enlaces permiten reenvío. Revisar los mensajes `Email notification failed` sin datos personales ni secretos. La cola es acotada; bajo saturación la recuperación mantiene su respuesta genérica y puede requerir reintento.

## Configuración en el VPS

Los archivos `docker-compose.preview.yml`, `docker-compose.access.yml` y `.env.preview` pertenecen al VPS y no están en este repositorio. Se conservan y se añade `docker-compose.email.yml` exclusivamente como overlay de variables de la API. El script comprueba la pila existente y aborta si no la encuentra; no crea una base nueva.

Tras aprobar y fusionar la PR #26 con `develop`, usar exclusivamente la rama `develop` en el VPS. Antes de actualizar, consultar `git status --short` y comprobar que las modificaciones locales de los Compose preview/access y Caddy permanecen; nunca usar `git reset --hard` ni borrar volúmenes para forzar el despliegue.

```bash
cd /opt/guatequeriders
git status --short
git fetch origin develop
git switch develop
git pull --ff-only origin develop
chmod 600 .env.preview
nano .env.preview
```

Añadir o actualizar únicamente estas variables. Conservar todas las demás, especialmente DB, JWT, UNSUBSCRIBE, Stripe, dominio, proyecto Compose y merchandising. `APP_PUBLIC_URL` debe ser el origen HTTPS que utilizan actualmente los usuarios, sin fragmento ni parámetros. Introducir la contraseña real dentro del editor, nunca en un comando, PR o GitHub. Si contiene `$`, usar comillas simples en el archivo dotenv.

```dotenv
APP_PUBLIC_URL=https://guatequeriders.es
MAIL_ENABLED=true
MAIL_HOST=smtp.mail.ovh.net
MAIL_PORT=465
MAIL_SMTP_AUTH=true
MAIL_SSL=true
MAIL_STARTTLS=false
MAIL_USERNAME=info@guatequeriders.es
MAIL_PASSWORD='INTRODUCIR_EN_EL_VPS'
MAIL_FROM=info@guatequeriders.es
```

El host y el puerto corresponden a la [configuración oficial de OVH Zimbra](https://docs.ovhcloud.com/en/guides/web-cloud/email-and-collaborative-solutions/zimbra/landing-page-zimbra). El cliente comprueba el certificado y el nombre del servidor; SMTP de producción exige credenciales y TLS. No se ha autenticado contra OVH ni enviado correo real durante las pruebas. Configuración de DNS/SPF/DKIM/DMARC y recepción real deben verificarse con el administrador de OVH al habilitar el servicio.

Ejecutar con el SHA **del commit ya fusionado en develop y revisado**, no el SHA anterior de la rama de trabajo. El script comprueba la revisión exacta y aborta si difiere.

```bash
cd /opt/guatequeriders
git rev-parse HEAD
export EXPECTED_COMMIT=PEGAR_SHA_COMPLETO_DE_DEVELOP_APROBADO
bash scripts/deploy-account-security.sh
```

El script se adapta al VPS existente: usa `sudo docker compose -p guatequeriders-preview` con los archivos `docker-compose.preview.yml`, `docker-compose.access.yml` y el overlay `docker-compose.email.yml`. Comprueba que las definiciones de PostgreSQL y los volúmenes no cambien, exige que los servicios existentes estén en ejecución, verifica el correo cifrado y hace una nueva copia mediante `sudo systemctl start guatequeriders-backup.service`. Comprueba el éxito de ese servicio y la existencia del backup local verificado **antes** de reconstruir. No genera otra copia sin cifrar de `.env.preview`. El backup configurado actualmente es local; no implica que Google Drive esté activo.

Después construye API/web y los recrea con `up -d --no-deps api web`. No reinicia PostgreSQL ni elimina volúmenes. Comprueba el estado de la API desde el contenedor web y que Flyway haya aplicado V102. El chequeo evita `curl` público porque el acceso privado del preview devuelve una redirección HTTP 303.

**Limitación del acceso privado:** el Caddyfile local de preview protege también las rutas `/reset-password`, `/verify-email` y los endpoints de autenticación. Un usuario que abra el enlace del correo sin la cookie de acceso puede ser redirigido a `/__preview/login`, con riesgo de perder el fragmento `#token`. Para probar el flujo mientras sea privado, iniciar primero sesión en la pantalla de acceso preview en **el mismo navegador**, verificar que existe la cookie y después abrir el enlace original del correo. No asumir que funcionará para usuarios externos sin acceso previo. Antes del lanzamiento público, revisar y retirar conscientemente la barrera preview solo cuando los requisitos legales y de seguridad estén resueltos; no desproteger toda la web por conveniencia.

Comprobaciones posteriores:

```bash
cd /opt/guatequeriders
sudo docker compose -p guatequeriders-preview --env-file .env.preview -f docker-compose.preview.yml -f docker-compose.access.yml -f docker-compose.email.yml ps
sudo docker compose -p guatequeriders-preview --env-file .env.preview -f docker-compose.preview.yml -f docker-compose.access.yml -f docker-compose.email.yml logs --tail=100 api
sudo docker exec guatequeriders-preview-web-1 wget -qO- http://api:8080/api/health
curl -s -o /dev/null -w '%{http_code}\n' https://guatequeriders.es/
```

Con el acceso privado activo, `curl` público sin cookie normalmente devuelve 303; no indica que la API haya fallado. Comprobar manualmente el acceso del administrador existente y el perfil sin verificar. Probar envío real únicamente con una cuenta propia y con la cookie previa de preview; comprobar llegada de bienvenida, enlace de verificación, recuperación y revocación del JWT anterior. Verificar SPF, DKIM y DMARC en OVH. Las pruebas CI usan correo simulado y **no** garantizan la autenticación SMTP ni la entrega real.

Ante un fallo, mantener PostgreSQL y volúmenes intactos e inspeccionar registros; el backup se encuentra en `/var/backups/guatequeriders` con acceso restringido. V102 es aditiva, pero no volver al backend anterior después de realizar resets: ese backend no comprueba `session_version` y podría volver a aceptar JWT revocados. Corregir hacia delante o, si se autoriza una reversión del código, rotar `JWT_SECRET` en el VPS para invalidar todas las sesiones antes de arrancar la versión anterior; conservar la base y V102, sin `flyway clean` ni downgrade de esquema.

## Pruebas reproducibles sin envíos

```bash
cd apps/api
MAIL_ENABLED=false UNSUBSCRIBE_SECRET=test-only-unsubscribe-secret-long-enough ./mvnw test
cd ../web
npm ci
npm run build
npx playwright install chromium
npm run test:e2e
npm audit
```

Las pruebas Java fuerzan `app.mail.enabled=false`; la prueba de entrega usa exclusivamente un `JavaMailSender` simulado. Playwright intercepta toda la API. CI usa PostgreSQL 16 efímero para migración e integración de tokens y construye ambas imágenes Docker. Para PostgreSQL local de pruebas, configurar `TEST_POSTGRES_URL`, `TEST_POSTGRES_DRIVER=org.postgresql.Driver`, `TEST_POSTGRES_USER` y `TEST_POSTGRES_PASSWORD` exclusivamente contra una base desechable: la suite de integración usa `create-drop`. Nunca apuntar las pruebas al VPS.
