# Cuentas, suscripción y backups

> Decisiones tomadas el 2026-11-20. Se implementan en **F6.1** y **F6.2**.
> Este documento manda sobre cualquier otra nota anterior.

---

## 1. Modelo de cuentas

- El producto es **multi-cliente**: cada cliente tiene su propia cuenta y solo ve sus datos.
- **Una cuenta por cliente, un usuario por cuenta.** No hay varios usuarios dentro de una misma cuenta.
- **Las cuentas las crea el administrador.** No hay registro público.
- El identificador de la cuenta es un **correo electrónico**.
- **Autenticación obligatoria** para usar la app.
- Los datos de cada cuenta están **aislados** en el servidor y **cifrados en reposo**; el tránsito va por TLS.
- Las contraseñas se guardan con hash (Supabase Auth), nunca en texto plano.

## 2. Entidades del servidor

| Entidad | Campos |
|---|---|
| **cuenta** | id, email, nombre, estado (`activa` / `suspendida` / `eliminada`), creada_en |
| **suscripción** | cuenta_id, plan (`anual`), inicio, **vence**, estado (`vigente` / `vencida` / `cancelada`) |
| **backup** | id, cuenta_id, creado_en, nivel (`diario` / `semanal` / `mensual` / `manual`), ruta, bytes, hash, estado |
| **dispositivo** | id, cuenta_id, device_id, ultimo_acceso, version_app, activo |
| **auditoría** | id, cuenta_id, acción, detalle, creado_en |

## 3. Suscripción

- Plan **anual**. Estado vigente mientras `hoy <= vence` y no esté cancelada.
- **Al vencer: bloqueo total de la app.** No hay modo de solo lectura.
  - El inicio de sesión sigue funcionando para que el cliente pueda renovar.
  - **Los datos y los backups no se borran.** Al renovar, todo vuelve.
- El servidor es la autoridad. El teléfono guarda una **licencia local** con la fecha de vencimiento para poder validar sin red. La licencia se revalida al iniciar sesión y cada vez que la app vuelve a primer plano; si no hay red, manda la última guardada.
- **Sin suscripción no hay acceso:** una cuenta sin fila en `suscripciones` queda bloqueada con el mensaje de contacto al administrador. La activación y la renovación las hace el administrador.
- **Pago:** fuera de alcance por ahora. La activación y la renovación las hace el administrador. La pasarela se integra más adelante.

## 4. Backups

- Los genera **el servidor**, no el teléfono. La app pide la copia al terminar de sincronizar y el servidor decide si hay cambios.
- Son fotos del estado sincronizado de la cuenta en un momento dado.
- Formato: un JSON con categorías, mensajes, gastos e historial, guardado en una tabla privada de la cuenta (`backups`), con RLS y hash SHA-256. Postgres lo comprime y la base está cifrada en reposo.
- El hash se calcula sobre los datos, sin la hora de generación, para que dos copias idénticas den el mismo hash.
- **Ajuste 2026-12-09:** se descartó guardarlos como archivos en Storage con URL firmada. La tabla privada tiene menos piezas, la restauración es atómica y no hace falta descargar nada al teléfono.

### Retención escalonada

| Nivel | Copias | Regla |
|---|---|---|
| Diario | 7 | Una por día con cambios |
| Semanal | 4 | La del domingo (o la última de la semana) |
| Mensual | 12 | La del día 1 (o la última del mes) |
| Manual | 3 | Antes de restaurar o a pedido |
| **Total** | **26** | |

- Solo se crea una copia si el **hash de los datos cambió**.
- Al superar el cupo de un nivel, se elimina la más vieja **de ese nivel**.
- Un año de gastos ocupa del orden de 1 MB comprimido: 26 copias son baratas.

### Ejemplo de rotación diaria

Con 7 diarios: `1, 2, 3, 4, 5, 6, 7` → entra 8 → `2, 3, 4, 5, 6, 7, 8`.
La misma regla aplica a semanales y mensuales.

## 5. Restauración

1. El cliente reinstala e inicia sesión.
2. El servidor devuelve el estado de la cuenta, la suscripción y la lista de backups (nivel, fecha, tamaño).
3. La app ofrece:
   - **Continuar con lo último** (sincronización normal).
   - **Restaurar una copia** concreta.
4. Antes de restaurar se crea automáticamente una copia **manual** del estado actual.
5. La restauración la aplica **el servidor**, en una sola transacción: reemplaza categorías, mensajes, gastos e historial por la foto elegida. Después el teléfono vacía su base local y vuelve a bajar todo con el sync.
6. Queda registro en `auditoria`: cuenta, fecha, copia usada y copia previa.
7. Los cambios que no se hayan sincronizado se pierden: la app lo advierte antes de confirmar.

## 6. Dispositivo

- **Decisión pendiente.** Por ahora se asume **un dispositivo activo por cuenta**.
- Opciones cuando alguien inicia sesión en un segundo teléfono:
  - **Bloquear** el segundo dispositivo.
  - **Transferir**: se desactiva el anterior y queda activo el nuevo.
- Recomendación: transferir con confirmación explícita, porque el caso real es “cambié de teléfono”, no “uso dos a la vez”.

## 7. Seguridad

- Aislamiento por fila (RLS) en todas las tablas.
- Almacenamiento privado y URLs firmadas para los backups.
- Registro de auditoría para activaciones, restauraciones y cambios de dispositivo.
- Contraseñas con hash; nunca se envían ni se guardan en claro.

## 8. Roadmap

| Fase | Alcance | Estimación |
|---|---|---|
| **F6.1** | Cuentas, autenticación, aislamiento por cuenta y sincronización | ~2.5 semanas |
| **F6.2** | Suscripción, licencia offline, backups escalonados y restauración | ~1.5–2 semanas |

### Criterios de aceptación de F6.1

- Un cliente no puede ver ni escribir datos de otro.
- Reinstalar e iniciar sesión recupera el estado sincronizado.
- La app sigue capturando sin red.

### Criterios de aceptación de F6.2

- Al vencer, la app queda bloqueada y el login sigue disponible.
- Se crean y rotan los 7 + 4 + 12 backups sin intervención.
- Restaurar una copia deja los datos exactamente como estaban y genera la copia previa.

## 9. Decisiones abiertas

- **Dispositivo único:** ¿bloquear el segundo o transferir?
- **Cifrado:** en reposo (actual) vs. extremo a extremo (impediría que el servidor lea los backups).
- **Pasarela de pago:** se ignora por ahora.

## 10. Estado de implementación (2026-12-09)

- Proyecto Supabase vinculado y migraciones aplicadas.
- Login con email + contraseña, sesión persistida en el teléfono.
- Un dispositivo activo por cuenta; transferencia validada entre teléfonos.
- Sincronización con outbox, backfill del histórico y restauración completa por cuenta, validada en dispositivo.
- Plantilla de informe actual como predeterminada; la personalizada queda en backlog.
- **F6.2, sesión 1:** RPC `estado_suscripcion` aplicada en el servidor; licencia local guardada; bloqueo total al vencer; sección de suscripción en Ajustes. Las cuentas existentes quedaron activas por un año.
- **F6.2, sesión 2:** tabla `backups` con RLS; funciones `crear_backup` y `crear_backup_manual`; snapshot JSON con hash SHA-256; retención 7 + 4 + 12 + 3 probada contra la base. La app pide la copia automática al sincronizar y muestra el listado en Ajustes.
- **F6.2, sesión 3:** `restaurar_backup()` aplica la copia en una transacción, crea antes una copia manual y deja registro en `auditoria`. El teléfono vacía su base local y vuelve a bajar. Probado contra la base: los conteos quedaron idénticos.
- **Pendiente:** prueba en dispositivo (bloqueo al vencer, copia manual y restauración).
