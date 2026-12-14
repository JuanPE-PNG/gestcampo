# Memoria del proyecto — GestCampo

> **Última actualización:** 2026-12-14
> **Fase actual:** F8 en curso — sesiones 1 a 5 hechas; queda la prueba de usabilidad (sesión 6)
> **Versión de la app:** 0.1.0

---

## 0. Instrucciones para quien retome el proyecto

Este archivo es la fuente de contexto entre sesiones. Si estás leyendo esto en un chat nuevo:

1. **Leelo completo antes de escribir código.**
2. Leé también `docs/WORKFLOW.md`: el flujo de trabajo y las pruebas son obligatorios. Si el trabajo toca F6, leé `docs/CUENTAS_Y_BACKUPS.md`; si toca el parser, `docs/DECISION_PARSER.md`.
3. Verifica el estado real con `git log --oneline -10` y `npm run verify`.
4. **No implementes nada fuera del alcance congelado (§3)** sin que el dueño lo pida.
5. Al terminar la sesión: actualiza §7 (roadmap), §8 (estado), §9 (deudas) y §12 (bitácora), y haz commit.

**Idioma:** documentación y nombres de dominio en español. Las APIs de librerías, en inglés.

---

## 1. Qué es el proyecto

Aplicación **Android** para una persona que trabaja en el campo y registra los gastos del día escribiendo en un chat propio, de la misma manera en que hoy usa WhatsApp.

Durante el día no tiene internet. Anota en el teléfono; cada anotación se guarda al instante. De noche, al llegar a la casa, sincroniza desde el mismo teléfono, revisa lo del día, corrige lo que haga falta y genera los informes.

**El objetivo es eliminar el trabajo manual de la noche:** hoy pasa todo a mano a Excel, cambia entre hojas y hace los cálculos. La app reemplaza ese traspaso.

**No usa computadora en ningún punto del flujo.** Todo termina en el teléfono.

El producto se vende por **suscripción anual** a varios clientes. Cada cliente tiene su cuenta, creada por el administrador y asociada a un correo; la información queda aislada y cifrada por cuenta.

---

## 2. Restricciones del producto (no negociables)

- **Android únicamente.** Desarrollo con Expo.
- **Offline primero:** capturar e informar sin red. La red solo se necesita para sincronizar.
- **Una cuenta por cliente, un usuario por cuenta.** El sistema es multi-cliente: cada cliente ve solo sus datos. No hay varios usuarios dentro de una misma cuenta, ni roles, ni permisos.
- **Suscripción anual** con fecha de vencimiento. Al vencer, **bloqueo total** de la app; el login sigue disponible para renovar y los datos no se borran.
- **Cuentas creadas por el administrador**, asociadas a un correo, con autenticación obligatoria y datos cifrados por cuenta.
- **Backups en el servidor**, con retención escalonada: 7 diarios + 4 semanales + 12 mensuales + 3 manuales.
- **Un dispositivo por cuenta** (pendiente decidir si el segundo se bloquea o se transfiere).
- **Una sola caja.** No se registra de dónde salió el dinero; solo importa el monto.
- **Una sola moneda.**
- **Un solo centro de costo:** la finca.
- **No se cierran días.** Cualquier fecha pasada es editable en cualquier momento, para siempre. Un gasto avisado al día siguiente se agrega al día que corresponde.
- **El chat es una vista, no un almacén aparte.** Muestra el segmento actual: desde el inicio del día local o desde el último “Nuevo chat”. Los mensajes anteriores no se borran; sus gastos siguen en Días.
- **Categorías creadas por el usuario.** Sin límite. “Otros” existe siempre y no se puede borrar.
- **Todo se puede exportar:** PDF para entregar y Excel para trabajar los números.
- **Nada se borra:** se corrige, se anula o se versiona.

---

## 3. Alcance congelado

**Entra:**

- Chat de captura offline, texto y voz.
- Parser de texto libre a gastos; un mensaje puede generar varios gastos.
- Vista por día con edición libre, sin cierres.
- Categorías dinámicas con “Otros” obligatoria.
- Informes diario, semanal, mensual, anual y por período libre, en PDF.
- **Exportación a Excel.**
- Cuentas, suscripción anual, sincronización con nube y backups rotativos en el servidor.

**No entra:**

- iOS.
- Multiusuario dentro de una misma cuenta (sí existe multi-cliente).
- Presupuestos o alertas.
- OCR de recibos.
- Bot de WhatsApp.
- Integraciones contables.
- Gráficos avanzados.
- Plantillas de informe personalizadas (logo, encabezado, colores, campos): queda en el backlog posterior a la v1.

---

## 4. Decisiones técnicas congeladas

| Tema | Decisión |
|---|---|
| Nombre | **GestCampo** (tagline: “Tus cuentas del campo, al día”) |
| Identificadores | slug `gestcampo` · scheme `gestcampo` · package `com.gestcampo.app` |
| Framework | Expo SDK 58 + React Native + TypeScript |
| Navegación | `expo-router` (4 pestañas) |
| Base local | SQLite (`expo-sqlite`), con migraciones versionadas |
| IDs | UUID v4 generados en el dispositivo |
| Dinero | Enteros en unidades menores (centavos). Nunca flotantes |
| Fechas de negocio | Día local `YYYY-MM-DD`; instantes en ISO 8601 UTC |
| Mensajes | Append-only: no se editan ni se borran |
| Borrado | Lógico: estado `anulado` |
| Categorías | Tabla dinámica, sin enums en el código |
| Informes | Un modelo de informe y dos exportadores: PDF y Excel |
| PDF | `expo-print` (HTML → PDF) |
| Excel | SheetJS (`xlsx`) en el dispositivo |
| Archivos | `expo-file-system` + `expo-sharing` |
| Backend | Supabase (Postgres + Auth + Storage). Proyecto `yrclrxpvplzzynfvqjdg`, región `us-east-2` |
| Autenticación | Email + contraseña; cuentas creadas por el administrador |
| Sesión local | AsyncStorage (evaluar SecureStore más adelante) |
| Pruebas | `jest-expo` para dominio y datos |

**Regla de arquitectura:** la UI no calcula nada. Sumas, agrupaciones y formateos viven en el dominio.

---

## 5. Arquitectura

```
UI (expo-router)
 ├─ Chat        ├─ Días        ├─ Informes        └─ Ajustes
                        │
Dominio (sin UI, testeable)
 ├─ captura          mensajes append-only
 ├─ parser           texto/audio → gastos + confianza
 ├─ gastos           CRUD, historial, anulación
 ├─ categorías       dinámicas + "Otros"
 ├─ agregación       totales y agrupaciones
 └─ informe          modelo único del período
                        │
Infraestructura
 ├─ SQLite + migraciones
 ├─ exportadores: PDF | XLSX
 ├─ sync (outbox)
 ├─ voz (grabación + transcripción)
 └─ archivos + compartir
                        │
Supabase: auth · Postgres · storage
```

Estado actual: solo existe la capa de UI (esqueleto) y dos piezas de dominio (`types.ts`, `money.ts`).

---

## 6. Modelo de datos

| Entidad | Campos esenciales |
|---|---|
| **mensaje** | id, deviceId, creadoEn, tipo, texto, audioUri, estadoParseo |
| **gasto** | id, mensajeId, fecha, montoMenor, moneda, concepto, categoriaId, equipo, nota, estadoCiclo, estadoSync, version |
| **categoría** | id, nombre, orden, esRespaldo |
| **historial** | gastoId, campo, valorAnterior, valorNuevo, autor, motivo, fecha |
| **informe** | id, tipo, desde, hasta, filtros, generadoEn, datosHash, archivo |
| **outbox** | opId, entidad, entidadId, tipo, payload, estado, intentos, error |

Entidades del servidor (F6), no locales:

| Entidad | Campos esenciales |
|---|---|
| **cuenta** | id, email/teléfono, nombre, estado |
| **suscripción** | cuentaId, plan, inicio, vence, estado, referencia de pago |
| **backup** | id, cuentaId, creadoEn, motivo, ruta, bytes, hash |

Estados:

- **Ciclo:** `propuesto` → `revisado` · `anulado`.
- **Sincronización:** `local` → `en_cola` → `sincronizado` · `error`.

Los dos ejes son independientes. “Sincronizado” no significa “terminado”.

### Invariantes

1. No existe un gasto sin un mensaje de origen.
2. Ningún mensaje se modifica ni se elimina.
3. Ninguna edición destruye el valor anterior.
4. Escribir no depende de la red.
5. Generar un informe no depende de la red.
6. Sincronizar no altera contenido.
7. Un error de red deja el sistema consistente y reintentable.
8. Los montos son enteros en unidad mínima, con moneda explícita.
9. Cualquier día pasado se puede editar, sin excepciones.
10. Todos los datos son exportables completos sin la app.

### Regla del precio unitario

El monto de un gasto es **lo que se pagó en total**, no el precio de cada
unidad: `12 tuercas por 12 mil` son 12.000 en total. El valor unitario se
**calcula** (total ÷ cantidad) y se muestra en el chat, en Días, en el PDF y en
el Excel. No se guarda como campo aparte. Con cantidad 1 o sin monto no se
muestra.

### Regla de “Otros”

Un gasto que no encaja en ninguna categoría **no queda sin clasificar**: va a
`Otros` y se le asigna una **etiqueta** con el nombre exacto del gasto
(ejemplo: `2 kilos de arroz por 5 mil` → categoría `Otros`, etiqueta `arroz`).

- La etiqueta es texto libre, normalizado (minúsculas, sin tildes).
- Sirve para agrupar los gastos de “Otros” en los informes.
- Si una etiqueta se repite mucho, más adelante se podrá proponer crear una
  categoría propia (fuera del alcance de F1).
- `Otros` siempre existe y no se puede borrar.

---

## 7. Roadmap y estado

| Fase | Alcance | Estado |
|---|---|---|
| **F0** | Fundaciones: repo, Expo, estructura, tema, documentación, pruebas | Completada (queda build de desarrollo) |
| **F1** | Spike del parser con datos de prueba | **Completada** |
| F2 | Captura offline (chat + persistencia) | **Completada** |
| F3 | Gastos estructurados (parser, edición, historial, anulación) | **Completada** |
| F4 | Días, categorías y flujo de revisión | **Completada** |
| F5 | Informes PDF + exportación Excel | **Completada** |
| F6.1 | Cuentas, autenticación, aislamiento por cuenta y sincronización | **Completada** |
| F6.2 | Suscripción, bloqueo al vencer, backups escalonados y restauración | **Completada** (queda prueba en dispositivo) |
| F7 | Voz | **Completada** (queda prueba en dispositivo) |
| F8 | UX/UI y accesibilidad | **En curso** (sesiones 1 a 5 hechas) |
| F9 | Endurecimiento, rendimiento y piloto | Pendiente |

Hitos usables: **M1** al terminar F2 (bloc de notas), **M2** al terminar F4 (registro completo), **M3** al terminar F5 (MVP con informes).

### F0 en detalle

- [x] Repositorio git inicializado.
- [x] Proyecto Expo SDK 58 con TypeScript.
- [x] `expo-router` con 4 pestañas: Chat, Días, Informes, Ajustes.
- [x] Tokens visuales base (`src/theme/tokens.ts`).
- [x] Tipos del dominio (`src/domain/types.ts`).
- [x] Utilidad de dinero con pruebas (`src/domain/money.ts`).
- [x] Scripts `typecheck`, `lint`, `test`, `verify`.
- [x] ESLint configurado (`eslint.config.js`).
- [x] Bundle Android validado (`expo export`).
- [x] Documentación del proyecto (`docs/`).
- [x] `npm run verify` en verde (16 pruebas).
- [x] Probada en dispositivo Android real.
- [ ] Crear build de desarrollo (EAS o `expo run:android`).

### F1 en detalle

Sesiones definidas para el spike del parser:

- [x] **1.** Contrato (`src/domain/parser/types.ts`) y 27 casos adversarios.
- [x] **2.** Corpus de desarrollo (120) y de reserva (50), con pruebas de integridad.
- [x] **3.** Normalización y extracción de monto (100% en desarrollo).
- [x] **4.** Segmentación, concepto, cantidad/unidad y equipo (100% en desarrollo).
- [x] **5.** Categorías, confianza y banderas de revisión (100% en desarrollo).
- [x] **6.** Medición sobre reserva y adversarios, decisión y cierre.

Resultados del cierre (detalle en `docs/DECISION_PARSER.md`):

| Corpus | Estructura | Categorías | Montos |
|---|---|---|---|
| Desarrollo (120) | 100% | 100% | 100% |
| Reserva (50) | 100% | 100% | 100% |
| Adversarios (27) | 88.9% | 93.1% | 100% |
| **Total (197)** | **98.5%** | **99.2%** | **100%** |

Decisión: **parser por reglas, local, sin IA externa**. Los tres fallos adversarios (sinónimos, abreviatura “rep.” y cláusula sin monto) pasan a F3.

### F2 en detalle

- [x] SQLite local (`expo-sqlite`) con migraciones por `PRAGMA user_version`.
- [x] Tabla `mensajes` con triggers que impiden editar y borrar.
- [x] `device_id` generado una vez y persistido.
- [x] Chat funcional: burbujas, hora local, envío, estado vacío, error y reintento.
- [x] 9 pruebas de datos con SQLite real en memoria (`better-sqlite3`).
- [x] Prueba manual en el teléfono: modo avión, 20 mensajes, matar la app y reabrir. **Funciona.**

### F8 en detalle (UX/UI)

Fase dedicada a que la app se vea y se sienta bien, **después** de F7 y **antes** del endurecimiento y el piloto. Las decisiones de diseño se aplican de forma continua; F8 es la pasada de cierre.

Sesiones:

- [x] **Sesión 1. Sistema visual y componentes base.** Tokens definitivos (color, tipografía con alturas de línea, espaciado, sombras), contraste verificado con pruebas WCAG y componentes reutilizables: botón, tarjeta, fila de información, campo, aviso y estados. Aplicado a Ajustes y al encabezado común.
- [x] **Sesión 2. Chat.** Separadores por día en la lista, selector de chats anteriores del mismo día con su historial, aviso de “estás viendo un chat anterior”, y estados de carga, vacío y error con componentes compartidos.
- [x] **Sesión 3. Días y detalle del día.** Tarjetas de día con total y badges, resumen del día con botón de revisión, filtros accesibles y gastos con etiqueta completa para el lector de pantalla.
- [x] **Sesión 4. Informes.** Selector de período accesible, campos de fecha con etiqueta, vista previa con total y grupos leídos completos, calidad del dato con avisos y botones de PDF y Excel compartidos.
- [x] **Sesión 5. Onboarding, háptica e ícono.** Bienvenida de tres pasos (una sola vez, después del login y debajo del bloqueo de suscripción), vibración corta al guardar y al revisar, ícono adaptativo, monocromo, splash y favicon nuevos generados por script, y repaso de objetivos táctiles.
- [x] **Ajustes posteriores.** Tildes rotas del informe, Excel más claro (portada, filtros, totales) y precio unitario derivado en app, PDF y Excel. Diagnóstico de voz en Ajustes.
- [ ] **Sesión 6. Prueba de usabilidad.** Con la persona real, en el teléfono.

F9 queda como estaba: endurecimiento, rendimiento y piloto de dos semanas.

### F3 en detalle

- [x] **Sesión 1.** Esquema v2: categorías, gastos e historial; triggers de protección.
- [x] Conversión pura de borradores del parser a gastos (`src/domain/gastos/desde-mensaje.ts`).
- [x] Persistencia transaccional de los gastos de un mensaje y estado de interpretación.
- [x] **Sesión 2.** Gastos visibles bajo cada mensaje, editor, anulación con motivo e historial.
- [x] **Sesión 3.** Sinónimos, abreviaturas y cláusula sin monto; cierre de F3.
- [x] 23 pruebas nuevas (122 en total).
- [x] **Corrección 2026-12-09.** Un mensaje sin intención de gasto (saludos, cortesías) no genera ningún gasto; una cantidad se separa del monto (`1231 alfileres a mil pesos` → un gasto de 1.000 con cantidad 1231) y solo `c/u` o `cada uno` multiplica.

### F4 en detalle

- [x] **Sesión 1.** Resúmenes por día, gastos por fecha, revisión individual y del día, y CRUD de categorías.
- [x] **Sesión 2.** Pantalla Días con totales y badges; detalle del día con filtros, revisión y edición.
- [x] **Sesión 3.** Categorías en Ajustes: crear, renombrar y eliminar con reasignación a “Otros”.
- [x] **Cierre.** El parser sugiere también las categorías creadas por el usuario, por nombre.
- [x] 18 pruebas nuevas (140 en total).

### F5 en detalle

- [x] **Sesión 1.** Períodos (diario, semanal, mensual, anual, personalizado), modelo único de informe y agregaciones por categoría, equipo y día.
- [x] **Sesión 2.** Pantalla de informes, selector de período, vista previa y PDF compartible.
- [x] **Sesión 3.** Exportación a Excel con cinco hojas, montos numéricos y total con fórmula.
- [x] 20 pruebas nuevas (163 en total).

### F6.1 en detalle

- [x] **Sesión 1.** Proyecto Supabase vinculado y migración base aplicada: cuentas, suscripciones, dispositivos, categorías, mensajes, gastos e historial, con RLS y RPC de dispositivos.
- [x] Cliente de Supabase, sesión persistida, pantalla de login y cierre de sesión.
- [x] **Sesión 2.** Registro del dispositivo, bloqueo cuando la cuenta está activa en otro teléfono y transferencia con confirmación.
- [x] **Sesión 3.** Outbox, subida de cambios, backfill del histórico y traída completa para restaurar.
- [x] 9 pruebas nuevas (176 en total).
- [x] **Prueba en dispositivo:** primera sincronización, cambios subidos y transferencia entre teléfonos validados.

### F6.2 en detalle

- [x] **Sesión 1.** Suscripción anual: RPC `estado_suscripcion`, licencia local por cuenta, bloqueo total al vencer y sección de suscripción en Ajustes.
- [x] Migración aplicada: las cuentas existentes quedaron activas por un año; las nuevas las activa el administrador.
- [x] 19 pruebas nuevas (208 en total).
- [x] **Sesión 2.** Backups escalonados en el servidor: tabla `backups` privada, snapshot JSON con hash SHA-256, retención 7 diarios + 4 semanales + 12 mensuales + 3 manuales y rotación probada en la base.
- [x] 6 pruebas nuevas (214 en total).
- [x] **Sesión 3.** Restauración desde una copia: `restaurar_backup()` atómica, copia manual previa, auditoría, vaciado local y bajada completa. Probada contra la base con los conteos idénticos.
- [x] 7 pruebas nuevas (221 en total).
- [ ] Prueba en dispositivo: vencer una cuenta de prueba y confirmar el bloqueo y el login; crear una copia manual y restaurarla desde Ajustes.

### F7 en detalle

- [x] **Sesión 1.** Grabación de voz con `expo-audio` (incluido en Expo Go): botón de micrófono, barra de grabación con duración, tope de dos minutos, grabación mono a 16 kHz guardada en documentos y reproducción dentro de la burbuja.
- [x] La nota se guarda como mensaje `audio` con `audio_uri` y queda `pendiente` de transcripción; todavía no genera gastos.
- [x] 8 pruebas nuevas (232 en total).
- [x] **Sesión 2.** Transcripción local con Whisper (`whisper.rn`, modelo base multilingüe de 57 MB): descarga desde Ajustes, transcripción a texto, limpieza de ruido, envío al parser y gastos creados.
- [x] El audio se graba en WAV 16 kHz mono, que es lo que Whisper decodifica. La transcripción se guarda aparte (`mensajes.transcripcion`) para no editar el mensaje.
- [x] `expo-audio` se cambió a `AudioStream` para poder escribir WAV; el bundle Android sigue exportando.
- [x] 6 pruebas nuevas (238 en total).
- [x] **Sesión 3.** Reintento desde la burbuja, bloqueo de transcripciones simultáneas y gastos sin duplicar si se reintenta. La nota fallida queda `con_error` y no pierde el audio.
- [x] 8 pruebas nuevas (246 en total).
- [ ] Crear el build de desarrollo y probar la voz real: `whisper.rn` es nativo y **no funciona en Expo Go**. Perfil `development` ya configurado; falta vincular EAS y compilar.
- [ ] Decidir si el audio se sube al servidor (hoy solo se sincroniza la ruta local y la transcripción no sale del teléfono).

Archivos creados en F1:

```
src/domain/parser/types.ts              contrato del parser
src/domain/parser/categorias-prueba.ts   cinco categorías fijas del spike
src/domain/parser/corpus-types.ts       tipos del corpus
src/domain/parser/corpus-adversarios.ts 27 casos que rompen todo
src/domain/parser/corpus-desarrollo.ts  120 casos generados para ajustar reglas
src/domain/parser/corpus-reserva.ts     50 casos generados, no se tocan hasta el cierre
src/domain/parser/corpus.test.ts        pruebas de integridad del corpus
src/domain/parser/parser.ts             motor: segmentación y concepto
src/domain/parser/clasificar.ts         categorías por palabras clave + Otros/etiqueta
src/domain/parser/medir-estructura.ts   medición de la estructura completa
src/domain/parser/estructura-corpus.test.ts  umbral de calidad sobre desarrollo
scripts/generar-corpus.mjs              generador reproducible (semilla fija)
```

---

## 8. Estado actual del repositorio

**Funciona:**

- La app compila y navega entre las 4 pestañas.
- Cada pantalla muestra su fase y lo que va a incluir.
- `parsearMonto` / `formatearMonto` con pruebas unitarias.
- Contrato del parser, 27 casos adversarios y corpus generado (120 + 50).
- Pruebas de integridad del corpus (11 pruebas).
- Normalización, números en palabras y extracción de montos, con medición (100% en el corpus de desarrollo).
- Motor del parser: segmentación, concepto, cantidad/unidad, equipo y total por precio unitario (100% en desarrollo).
- Clasificación por categorías con regla de **Otros + etiqueta** y confianza por campo.
- Evaluación final de F1 con reserva y adversarios, y decisión documentada en `docs/DECISION_PARSER.md`.
- Chat offline funcional: guarda mensajes en SQLite al instante, con triggers de inmutabilidad.
- Gastos estructurados: el parser convierte cada mensaje en gastos persistidos, con categoría, etiqueta, equipo y confianza.
- Edición y anulación de gastos con historial de cada cambio y selector de categoría.
- Parser con sinónimos, abreviaturas y cláusula sin monto; adversarios al 100%.
- Resúmenes por día, revisión de gastos y CRUD de categorías.
- Pantalla Días con totales, badges y detalle por fecha con filtros y edición.
- Ajustes con gestión de categorías: crear, renombrar y eliminar.
- El parser sugiere las categorías creadas por el usuario cuando su nombre aparece en el concepto.
- Chat con respuesta visual de GestCampo y segmentos nuevos por día sin borrar mensajes.
- Modelo único de informe con períodos y agregaciones por categoría, equipo y día.
- Pantalla de informes con vista previa y PDF compartible.
- Exportación a Excel con hojas de gastos, resúmenes y datos.
- Login con Supabase (email + contraseña), sesión persistida y cierre de sesión.
- Registro de dispositivo y transferencia con bloqueo del teléfono anterior.
- Sincronización con outbox, backfill del histórico y restauración completa por cuenta.
- Sincronización y transferencia entre teléfonos **validadas en dispositivo**.
- Un saludo o un comentario suelto (`Hola`, `Buenas tardes`, `Gracias`) **no genera gastos**.
- Cantidad y monto separados: `1231 alfileres a mil pesos` → 1.000 en total; solo `c/u` o `cada uno` multiplica.
- Suscripción anual: estado en Ajustes, licencia local y bloqueo total al vencer.
- Backups del servidor: 7 diarios + 4 semanales + 12 mensuales + 3 manuales, con hash y rotación; listado y copia manual en Ajustes.
- Restauración de una copia desde Ajustes: el servidor guarda el estado actual, aplica la copia en una transacción y deja auditoría; el teléfono vuelve a bajar todo.
- Grabación de notas de voz desde el chat (micrófono, duración, tope de dos minutos) y reproducción en la burbuja.
- Transcripción local de las notas con Whisper: el texto se interpreta igual que un mensaje escrito y genera los gastos. Funciona sin internet una vez descargado el modelo.
- Reintento de transcripción desde la burbuja; una nota fallida queda guardada y no duplica gastos al reintentar.
- Sistema visual con contraste verificado (WCAG) y componentes reutilizables: botón, tarjeta, campo, aviso y estados.
- Chat con separadores por día, selector de chats anteriores del mismo día y su historial, y estados de carga/vacío/error unificados.
- Días y detalle del día con tarjetas, badges, filtros accesibles y gastos anulados legibles (sin bajar el contraste).
- Informes con selector accesible, campos con etiqueta, vista previa leída completa y botones de PDF y Excel unificados.
- Onboarding de tres pasos, una sola vez; vibración al guardar y al revisar; ícono, splash y favicon propios.
- Precio unitario derivado del total y la cantidad, visible en el chat, en Días, en el PDF y en el Excel.
- Excel con portada, filtros, totales y columnas de cantidad y precio unitario; PDF con detalle más claro y fila de total.
- `npm run verify` ejecuta typecheck, lint y tests (277 pruebas).

**No existe todavía:**

- Prueba de usabilidad con la persona real (F8, sesión 6).
- Diagnóstico del fallo de transcripción de voz en el APK: queda registrado en Ajustes → Voz.
- Build de desarrollo y prueba de voz en dispositivo (F7).
- Prueba en dispositivo de F6.2 (bloqueo, copia y restauración).

**Comandos:**

```bash
npm install          # instalar dependencias
npm start            # servidor de desarrollo
npm run android      # abrir en Android
npm run typecheck    # TypeScript
npm run lint         # ESLint
npm test             # pruebas
npm run verify       # las tres anteriores, en orden
```

---

## 9. Deudas y decisiones pendientes

- **Moneda:** se asumió `COP` en `src/config.ts`. Confirmar con el dueño.
- **Equipo:** se mantiene como texto libre (`Gasto.equipo`). Confirmar si alcanza o si hace falta catálogo.
- **Package Android:** `com.gestcampo.app` (definido). No se puede cambiar después de publicar en Play Store.
- **Backend:** Supabase creado y vinculado. Proyecto `yrclrxpvplzzynfvqjdg` (región `us-east-2`); migraciones F6.1 aplicadas.
- **Usuario de prueba:** creado y funcionando. Login, sincronización y transferencia probados.
- **F6.2:** suscripción, bloqueo, backups y restauración hechos. Falta la prueba en dispositivo.
- **Suscripción:** política definida: **bloqueo total al vencer**. La pasarela de pago queda fuera de alcance por ahora; la activación es manual.
- **Cuenta sin suscripción:** queda bloqueada. El administrador debe insertar la fila en `suscripciones`; no hay activación automática.
- **Licencia local:** no está firmada criptográficamente. El servidor es la autoridad y se revalida al abrir la app y al volver a primer plano; falta decidir si hace falta firma asimétrica.
- **Backups:** definidos en `docs/CUENTAS_Y_BACKUPS.md`: en una tabla privada del servidor, 7 diarios + 4 semanales + 12 mensuales + 3 manuales. Se crean al sincronizar, no con un cron propio.
- **Backups y sincronización:** sin sincronizar no hay copia nueva, porque el servidor solo ve lo sincronizado.
- **Restauración y cambios sin subir:** al restaurar se descartan los cambios locales que no se habían sincronizado. La app lo advierte antes de confirmar.
- **Voz — motor de transcripción:** decidido: **Whisper local** (`whisper.rn`) con el modelo base multilingüe cuantizado (57 MB). Se descarga una vez y funciona sin internet.
- **Voz — build de desarrollo:** obligatorio. `whisper.rn` es nativo y no existe en Expo Go; ahí se puede grabar pero no transcribir. Falta crear el build (EAS o `npx expo run:android`).
- **Voz — rendimiento:** el modelo corre en CPU a 2 hilos. Falta medir cuánto tarda en el teléfono real y, si es lento, evaluar cuantización más chica o GPU.
- **Voz — audio y servidor:** hoy solo se sincroniza la ruta local del audio (`audio_uri`) y la transcripción queda en el teléfono. En otro teléfono la nota no suena. Falta decidir si se sube a Storage.
- **Voz — reintento:** resuelto. Desde la burbuja se puede reintentar; los gastos no se duplican y dos transcripciones de la misma nota no corren a la vez.
- **Voz — fallo en el APK:** la transcripción no funcionó en el build de prueba. Se agregó diagnóstico (Ajustes → Voz muestra el último error y los datos del audio, y hay un botón “Probar con la última nota”). Falta leer ese mensaje para corregir la causa.
- **Precio unitario:** se deriva del total y la cantidad; no se guarda. Si una compra no trae cantidad, no se puede mostrar.
- **Conectividad:** la app no detecta “sin conexión” porque funciona offline; el estado se comunica con la barra de sincronización. Si hace falta un aviso explícito, hay que sumar NetInfo.
- **Dispositivo:** falta decidir si el segundo teléfono se bloquea o se transfiere.
- **Cifrado:** en reposo por ahora; evaluar extremo a extremo más adelante.
- **EAS:** `eas.json` con perfil `development` (APK) y `expo-dev-client` instalado. Falta vincular el proyecto EAS y compilar.
- **Dependencias:** `npm audit` en 0 y `expo-doctor` 20/20. `xlsx` se instala desde el CDN oficial de SheetJS (0.20.3) porque la versión de npm (0.18.5) tiene vulnerabilidades sin parche. Los parches transitivos (cross-spawn, glob, minimatch, terser, test-exclude) se fuerzan con `overrides` en `package.json`.
- **Ícono:** generado por `scripts/generar-iconos.py` (libreta con tilde). Es una base sólida; si el dueño quiere otra marca, se cambia el script y se regenera todo.
- **Voz:** falta elegir librería y confirmar que requiere development build.
- **Datos de prueba:** se van a generar sintéticos; no se usan datos reales.
- **Parser — cantidad en palabras:** `mil alfileres a 1000` todavía se lee como dos montos. Falta reconocer cantidades escritas en palabras (hoy solo dígitos).
- **Parser — gastos fantasma anteriores:** los mensajes viejos como `Hola` ya crearon gastos con monto nulo. No se borran: se anulan a mano desde el día.

---

## 10. Riesgos

| Riesgo | Mitigación |
|---|---|
| Parser con baja precisión | F1 antes de construir pantallas; set de prueba medible |
| SheetJS con problemas en RN | Probarlo temprano; plan B: generar Excel en el backend |
| Voz nativa en Expo | Development build desde F0 |
| Pérdida de datos antes de la nube | Exportación manual temporal + aviso en la app |
| Crecimiento del alcance | §3 de este documento es un contrato |

---

## 11. Backlog posterior a la v1

Ideas confirmadas para después del lanzamiento, sin entrar en el alcance actual:

- **Plantillas de informe personalizables.** Mantener la plantilla actual como opción por defecto y permitir otra con logo, encabezado, colores, campos visibles y pie.
  - El modelo `Informe` es el contrato: no cambia.
  - `generarHtmlInforme` es el renderizador actual del PDF; se puede convertir en un registro de plantillas.
  - El Excel tiene su propio renderizador y puede evolucionar por separado.
  - La plantilla elegida se guardaría en la configuración de la cuenta.
- **Selector de chats anteriores del mismo día** (ya planificado dentro de F8).
- **Pasarela de pago** para renovar la suscripción sin intervención manual.
- **Multidispositivo**, si se decide permitir más de un teléfono por cuenta.

---

## 12. Bitácora

### 2026-12-14 — Ajustes: tildes, exportadores y precio unitario

- Se corrigió `informes.tsx`, que había quedado con caracteres rotos (“categorÃ­a”) por una reescritura con codificación equivocada.
- Excel: nueva portada con período y totales, filtros en el encabezado, fila de total en cada hoja y columnas de cantidad, unidad y precio unitario.
- PDF: detalle con cantidad y precio unitario, fila de total, filas alternadas y tarjeta de promedio.
- Precio unitario derivado (`total ÷ cantidad`) y visible también en el chat y en Días.
- Voz: los fallos se guardan con su motivo y los datos del audio; Ajustes → Voz muestra el último error y permite probar con la última nota. El chat avisa si falta el modelo.
- Pruebas: **277** (6 nuevas).

### 2026-12-14 — Dependencias al día y sin vulnerabilidades

- `npm audit`: de 25 avisos (1 crítico, 1 alto, 23 moderados) a **0**.
- `xlsx` pasó de 0.18.5 (npm, sin parche) a **0.20.3** desde el CDN oficial de SheetJS.
- `cross-spawn` 7.1.2, `glob` 14.0.9, `minimatch` 11.0.13, `terser` 5.51.4 y `test-exclude` 8.0.0 forzados con `overrides` para los árboles transitivos de Jest, Metro y Expo.
- `npx expo install --fix` subió el SDK a Expo 58.1.3 y React Native 0.88.2; `expo-doctor` queda en **20/20**.
- Pruebas: **271**, bundle Android exportado.

### 2026-12-14 — Textos en español neutro

- Se pasaron todos los textos visibles de la app (avisos, errores, botones, onboarding, pantallas) de voseo a español neutro con “tú”: “anota”, “revisa”, “puedes”, “intenta”.
- También se cambió “acá” por “aquí” y se corrigieron los comentarios y la documentación.
- Pruebas: **271** (sin cambios).

### 2026-12-10 — F8, sesión 5: onboarding, háptica e ícono

- Bienvenida de tres pasos con saltar, puntos de avance y botón “Empezar”. Se guarda en `meta` y no vuelve a aparecer; queda debajo del bloqueo de suscripción.
- Háptica con `expo-haptics`: confirmación al guardar un mensaje o una nota, al revisar un gasto o el día y al crear o restaurar una copia; aviso cuando algo falla.
- Ícono nuevo: libreta blanca con renglones y tilde sobre verde. Se generan `icon.png`, capas adaptativas (fondo, frente y monocromo), splash y favicon con `scripts/generar-iconos.py`.
- Repaso de objetivos táctiles: botones “Chats”/“Nuevo”, editar/eliminar categoría y reproducir nota pasaron a 44–48 puntos.
- `expo-doctor` encontró que faltaba `expo-asset` (peer de `expo-audio`): instalado para que el build de desarrollo no falle.
- Pruebas: **271** (3 nuevas del contenido del onboarding).
- Próximo paso: sesión 6 — prueba de usabilidad con la persona real.

### 2026-12-10 — F8, sesión 4: informes

- Encabezado, campos de fecha (`Campo`), avisos y botones compartidos. Los chips de período tienen estado `selected` y 44 puntos.
- La vista previa va en `Tarjeta`: total anunciado, grupos leídos como “Insumos: 45.000, 3 gastos, 60% del total”, calidad del dato con `Aviso` (aviso o éxito).
- PDF y Excel usan el mismo botón, con estado de carga; la nota aclara que se generan sin internet.
- Pruebas: **268** (sin cambios; sesión de interfaz).
- Próximo paso: sesión 5 — onboarding, háptica e ícono.

### 2026-12-10 — F8, sesión 3: días y detalle del día

- Días: encabezado y estados compartidos, tarjetas con sombra, total y badges con los colores semánticos del tema. La tarjeta se lee completa en el lector de pantalla (fecha, total, gastos y pendientes).
- Detalle: resumen con `Tarjeta`, botón “Marcar día como revisado” con el botón común y filtros con estado `selected` y 44 puntos de alto.
- Los gastos anulados ya no se atenúan con opacidad (bajaba el contraste): usan fondo de error y texto tachado.
- El botón “Revisar” de cada gasto tiene objetivo táctil de 48 puntos y etiqueta propia.
- Pruebas: **268** (sin cambios; la sesión es de interfaz).
- Próximo paso: sesión 4 — informes, onboarding, háptica e ícono.

### 2026-12-10 — F8, sesión 2: chat

- Separadores de día en la lista del chat (“Hoy”, “Ayer”, fecha), calculados para la lista invertida.
- **Selector de chats de hoy:** se guardan los inicios de cada segmento en `chat_segmentos`; el botón “Chats” abre un modal con hora y cantidad de mensajes.
- Al elegir uno anterior se ven sus mensajes con un aviso y un botón “Volver al actual”; la barra de entrada se oculta para no escribir en un chat viejo.
- Estados unificados: carga, vacío y error con `Cargando`, `EstadoVacio` y `Aviso`.
- Pruebas: **268** (6 nuevas).
- Próximo paso: sesión 3 — Días y detalle del día.

### 2026-12-10 — F8, sesión 1: sistema visual y componentes

- Tokens definitivos: colores con variantes semánticas (`primarySoft`, `successSurface`, `warningSurface`, `dangerSurface`), borde de control `borderStrong`, alturas de línea, pesos y sombras.
- Contraste WCAG verificado con pruebas: texto 16:1, secundario 5.4:1, sobre verde 9.1:1, errores 5.5:1, bordes de control 3.4:1. El verde de éxito se oscureció a `#166534` para pasar 4.5:1 sobre su fondo.
- Componentes nuevos en `src/components/ui/`: `Boton` (4 variantes, carga y estado accesible), `Tarjeta`, `FilaInfo`, `Campo`, `Aviso` y `Encabezado`/`Cargando`/`EstadoVacio`.
- Ajustes usa los componentes nuevos; el encabezado común también. Objetivos táctiles de 48 puntos y etiquetas de accesibilidad en las filas.
- Pruebas: **262** (16 nuevas).
- Próximo paso: sesión 2 — chat (burbujas, agrupación por fecha, estados y selector de chats del día).

### 2026-12-10 — F7, sesión 3: reintento y cierre

- La burbuja de una nota sin transcripción muestra **Reintentar**; al fallar se ve el motivo y la nota queda `con_error` sin perder el audio.
- `procesarNotaDeVoz` es idempotente: si ya hay gastos del mensaje, no los vuelve a crear.
- Un candado por mensaje evita dos transcripciones simultáneas de la misma nota.
- La burbuja distingue **Transcribiendo…**, **Sin transcribir** y **No se pudo transcribir**.
- Pruebas: **246** (8 nuevas), incluidas las del pipeline con base SQLite real y Whisper simulado.
- **F7 completada.** Pendiente: build de desarrollo y prueba de voz en el teléfono.

### 2026-12-10 — F7, sesión 2: transcripción local con Whisper

- Motor decidido: `whisper.rn` con el modelo base multilingüe cuantizado (`ggml-base-q5_1.bin`, 57 MB), corriendo en CPU.
- Ajustes → Voz: estado del modelo, descarga con progreso y aviso de que funciona sin internet.
- La grabación pasó a `AudioStream` + WAV 16 kHz mono, que es el formato que Whisper decodifica; el m4a anterior no servía.
- Al guardar la nota se transcribe en segundo plano y el texto va al parser, igual que un mensaje escrito. Los gastos aparecen sin recargar la pantalla.
- La transcripción se guarda en `mensajes.transcripcion` (migración local v6), no en el mensaje: el audio y el texto siguen inmutables y se puede reintentar.
- Se limpian etiquetas de ruido y frases típicas de alucinación; si no queda nada útil, la nota queda `con_error`.
- Pruebas: **238** (6 nuevas) y bundle Android exportado.
- `expo-dev-client` instalado y `eas.json` con perfil `development` (APK) para poder probar Whisper.
- Pendiente: build de desarrollo (la transcripción no corre en Expo Go), reintento y prueba en teléfono.

### 2026-12-10 — F7, sesión 1: grabación de voz

- `expo-audio` instalado y permiso de micrófono configurado en `app.json`. Se puede probar en Expo Go.
- Botón de micrófono en el chat; al grabar, la barra muestra “Grabando 0:07” y se detiene tocando.
- Grabación mono a 16 kHz guardada en la carpeta de documentos (no en caché), con tope de dos minutos y descarte de toques accidentales.
- La nota queda como mensaje de tipo `audio` con su `audio_uri`, en estado `pendiente`: todavía no genera gastos.
- Reproducción dentro de la burbuja, con duración.
- Pruebas: **232** (8 nuevas).
- Pendiente: **elegir el motor de transcripción** (offline con Whisper, reconocimiento del sistema o servidor).
- Deuda: el audio no se sube al servidor; solo se sincroniza la ruta.

### 2026-12-10 — Parser: "a" es el total, no el precio unitario

- Regla del dueño: el monto solo se multiplica por la cantidad cuando el mensaje dice `c/u` o `cada uno`.
- `12 galones de leche a 500 mil` → **500.000** (antes daba 6.000.000).
- `1231 alfileres a mil pesos` → un gasto de **1.000** con cantidad 1231 (antes 1.231.000).
- Se mantiene la cantidad genérica y el corpus de F1 en 100% (reserva y adversarios).
- Pruebas: **224** (3 nuevas).
- Próximo paso: **F7 — voz.**

### 2026-12-09 — F6.2, sesión 3: restauración

- `restaurar_backup(id)` en el servidor: crea primero una copia manual del estado actual, reemplaza categorías, mensajes, gastos e historial en una sola transacción y deja el registro en `auditoria`.
- La app advierte que se pierden los cambios sin sincronizar; al confirmar, restaura en el servidor, vacía la base local (quitando los triggers de inmutabilidad solo dentro de la transacción) y vuelve a bajar todo con el sync.
- Ajustes: cada copia se puede restaurar desde el listado.
- Probado contra la base real: la copia diaria dejó exactamente 5 categorías, 13 mensajes, 10 gastos y 5 de historial; se creó la copia previa y quedó la auditoría.
- Pruebas: **221** (7 nuevas).
- **F6.2 completada.** Pendiente: prueba en dispositivo (vencimiento, copia manual y restauración).

### 2026-12-09 — F6.2, sesión 2: backups escalonados

- Tabla `backups` privada por cuenta (RLS de solo lectura para el cliente) con snapshot JSON de categorías, mensajes, gastos e historial.
- `snapshot_cuenta()` arma la foto; `crear_backup()` decide los niveles (diario, semanal los domingos, mensual el día 1) y `crear_backup_manual()` crea una copia a pedido.
- Hash SHA-256 sobre los datos, sin la hora de generación: dos copias idénticas dan el mismo hash y la segunda se omite.
- Retención 7 + 4 + 12 + 3 con rotación del nivel más viejo cuando se pasa del cupo.
- La app pide la copia automática al terminar de sincronizar (best-effort) y Ajustes muestra el listado con nivel, fecha y tamaño, más “Crear copia manual”.
- Probado contra la base real: primera copia de 14 KB, segunda llamada `sin_cambios`, y 4 manuales dejaron 3.
- Pruebas: **214** (6 nuevas).
- Próximo paso: **sesión 3 — restauración** con copia manual previa y auditoría.

### 2026-12-09 — F6.2, sesión 1: suscripción y bloqueo al vencer

- Migración aplicada: RPC `estado_suscripcion()` y cuenta existente activada por un año. Las cuentas nuevas quedan sin suscripción hasta que el administrador las active.
- Dominio puro `suscripcion.ts`: días restantes, estado (vigente, por vencer, vencida, cancelada, sin suscripción, desconocida) y decisión de bloqueo con “hoy” inyectado.
- Licencia guardada por cuenta en `meta`: se lee al abrir y se revalida contra el servidor al iniciar sesión y al volver a primer plano; sin red manda la última guardada.
- Bloqueo total a pantalla completa, con “Verificar de nuevo” y “Cerrar sesión”. El login sigue disponible.
- Ajustes muestra plan, vencimiento, estado y días restantes.
- Pruebas: **208** (19 nuevas).
- Pendiente: backup escalonado, restauración y prueba del bloqueo en el teléfono.

### 2026-12-09 — Parser: mensajes sin gasto y precio unitario implícito

- Un mensaje formado solo por saludos o relleno (`Hola`, `Buenas tardes`, `Gracias`, `ok, listo`) devuelve **cero gastos** y no pide revisión.
- Se mantiene el gasto con monto nulo cuando hay una cosa concreta: `filtro de aceite` y `revisar la bomba de agua`.
- **Precio unitario implícito:** `a 29.000` después de una cantidad multiplica, igual que `c/u`. *(Sin efecto desde el 2026-12-10.)*
- **Cantidad genérica:** el número inicial ya no exige una unidad conocida. `Compré 1231 alfileres a mil pesos` → un gasto, cantidad 1231, total 1.231.000. *(El total correcto es 1.000 desde el 2026-12-10.)*
- El corpus de F1 sigue en 100% (reserva y adversarios).
- Pruebas: **189** (13 nuevas).
- Deuda anotada: cantidad escrita en palabras (`mil alfileres a 1000`).
- Próximo paso: **F6.2 — suscripción, bloqueo al vencer, backups y restauración.**

### 2026-12-09 — F6.1 cerrada

- Primera sincronización validada: backfill del histórico, subida de cambios y bajada de datos.
- Transferencia entre teléfonos validada: el anterior queda bloqueado y el nuevo toma la cuenta.
- Se corrigió el orden de montaje de proveedores: ahora envuelven la navegación desde el primer render.
- **F6.1 completada.**
- Próxima fase: **F6.2 — suscripción, bloqueo al vencer, backups escalonados y restauración.**

### 2026-12-07 — F6.1, sesión 3: sincronización

- Outbox local: cada cambio en mensajes, gastos, categorías e historial encola una operación.
- Backfill: la primera sincronización sube todo el histórico local que existía antes de F6.1.
- Push idempotente: upsert por id; mensajes e historial no se sobreescriben.
- Pull completo por cuenta: categorías, mensajes, gastos e historial, con paginación de 1000.
- Aplicación local con control de versión en gastos, protección de datos locales y reconciliación de categorías.
- Barra de sincronización en el chat y sección en Ajustes con pendientes y última sincronización.
- Se bloquea el uso de una cuenta distinta si el teléfono ya tiene datos de otra.
- Pruebas: **176** (9 nuevas).
- Pendiente: probar la primera sincronización y la restauración en el teléfono.

### 2026-11-30 — F6.1, sesión 2: dispositivo y transferencia

- Al iniciar sesión se registra el teléfono con `registrar_dispositivo`.
- Si la cuenta está activa en otro teléfono, se muestra un bloqueo a pantalla completa con la opción de transferirla.
- La transferencia desactiva el teléfono anterior; cuando ese teléfono vuelve a abrir la app, queda bloqueado y puede transferirla de vuelta.
- Si no hay red, se usa el último estado conocido y se permite seguir trabajando; la verificación se repite al volver a primer plano.
- Ajustes muestra el nombre del teléfono, su estado y un botón para verificar de nuevo.
- Pruebas: **167** (4 nuevas, interpretación de la respuesta del servidor).
- Próximo paso: sesión 3 — sincronización con outbox y restauración.

### 2026-11-30 — F6.1, sesión 1: Supabase y login

- Proyecto Supabase verificado y vinculado (`yrclrxpvplzzynfvqjdg`, `us-east-2`).
- Migración base aplicada con `supabase db push`: cuentas, suscripciones, dispositivos, categorías, mensajes, gastos e historial.
- RLS por cuenta y RPC `registrar_dispositivo` / `transferir_dispositivo` listos en el servidor.
- Cliente de Supabase, sesión persistida en AsyncStorage, pantalla de login y cierre de sesión.
- Variables en `.env.local` (ignorado); `.env.example` documentado.
- Próximo paso: crear un usuario de prueba en el dashboard y probar el login; después, sesión 2 (dispositivo y transferencia).

### 2026-11-28 — PDF/Excel verificados y plantillas al backlog

- Se confirmó en el teléfono que el PDF y el Excel se generan y se comparten.
- Causa del fallo anterior: Expo Go no permite leer la caché de `expo-print`; ahora el PDF se pide en base64 y se escribe en `documentDirectory`.
- Se agregó al backlog la posibilidad de mantener la plantilla actual o usar una personalizada (logo, encabezado, colores y campos).
- El modelo de informe queda separado de los renderizadores, que es lo que permite agregar plantillas sin tocar los cálculos.

### 2026-11-28 — F5, sesión 3: Excel y cierre

- Excel con cinco hojas: Gastos, Resumen categorías, Resumen días, Equipos y Datos.
- Montos como números, porcentajes con formato, fila de total con fórmula y columna de anchos.
- Archivo generado en el teléfono con `expo-file-system` y compartido con `expo-sharing`.
- Pruebas: **163** (4 nuevas, leyendo el archivo generado).
- **F5 completada.** Próxima fase: **F6.1 — cuentas, autenticación y sincronización**.

### 2026-11-28 — F5, sesión 2: pantalla de informes y PDF

- Pantalla Informes con períodos, fecha de referencia y rango personalizado.
- Vista previa: total, gastos, anulados, calidad del dato, categorías y equipos.
- PDF generado con `expo-print` y compartido con la hoja del sistema.
- HTML del informe probado: escapa texto del usuario, incluye hash y marca los gastos sin monto.
- Pruebas: **159** (4 nuevas).
- Próximo paso: sesión 3 — exportación a Excel y cierre de F5.

### 2026-11-28 — F5, sesión 1: modelo de informe

- Períodos diario, semanal (lunes a domingo), mensual, anual y personalizado.
- Modelo único de informe: total, cantidad, anulados, por categoría, por equipo, por día, listado y calidad del dato.
- Hash estable del informe para el pie del PDF y para detectar cambios.
- Consulta de gastos entre fechas.
- Pruebas: **155** (12 nuevas).
- Próximo paso: sesión 2 — pantalla de informes y PDF.

### 2026-11-28 — Chat: respuesta visual y chats nuevos

- Los gastos interpretados ahora aparecen como una **respuesta de GestCampo**, a la izquierda, con avatar e indicación de cuántos gastos entendió.
- Botón **“Nuevo”** en el chat: empieza un segmento nuevo sin borrar nada.
- El chat se reinicia solo al cambiar el día local.
- Se guarda un marcador `chat_desde` en `meta`; los mensajes anteriores siguen en la base y sus gastos en Días.
- 3 pruebas nuevas: metadatos, mensajes desde un instante y fecha local de un instante.
- Pruebas: **143**.
- Próxima fase: **F5 — informes PDF + Excel**.

### 2026-11-26 — F4, cierre: categorías dinámicas

- El parser recibe las categorías reales de la base y, si el nombre de una categoría del usuario aparece en el concepto, la sugiere.
- Las reglas fijas se saltan si su categoría ya no existe.
- El respaldo usa la categoría marcada como “Otros”.
- Pruebas: **140** (4 nuevas).
- F4 queda cerrada con el flujo completo: crear categoría → el parser la sugiere → editar/revisar en el día.

### 2026-11-26 — F4, sesión 3: cierre

- Ajustes real: lista de categorías, crear, renombrar y eliminar.
- Eliminar una categoría avisa que sus gastos pasan a “Otros” con etiqueta; “Otros” queda protegida.
- Validación de nombres vacíos y repetidos sin distinguir mayúsculas.
- Información de la app con versión y moneda.
- **F4 completada.** Próxima fase: **F5 — informes PDF + exportación Excel**.

### 2026-11-26 — F4, sesión 2: pantalla Días y detalle

- Pestaña Días real: lista de fechas con total, cantidad y badges de pendientes, sin monto y anulados.
- Detalle del día: total, gastos, filtros (todos, pendientes, sin monto, anulados), revisión individual y “marcar día como revisado”.
- Edición y anulación reutilizando el editor del chat.
- Fechas legibles: “Hoy”, “Ayer” y “25 nov 2026”; helper con 4 pruebas.
- Pruebas: **136**.
- Próximo paso: sesión 3 — categorías en Ajustes y cierre de F4.

### 2026-11-26 — F4, sesión 1: datos de días y categorías

- Resumen por día: total sin anulados, cantidad, pendientes, sin monto y sin categoría.
- Gastos por fecha y revisión individual o de todo el día, con historial.
- CRUD de categorías: crear, renombrar y eliminar; al eliminar, los gastos pasan a “Otros” con etiqueta.
- “Otros” protegida; nombres únicos sin distinguir mayúsculas.
- Migración v4 con índice único de nombres.
- Pruebas: **132** (10 nuevas).
- Próximo paso: sesión 2 — pantalla Días y detalle del día.

### 2026-11-26 — F3, sesión 3: cierre

- Parser: “repuestos” como sinónimo de reparación; abreviaturas “rep.”, “repa”, “repar” y “mant.” normalizadas.
- Una cláusula sin monto después de un separador ahora crea un gasto aparte con monto nulo.
- Re-medición: adversarios **27/27** en estructura, categorías y montos; reserva sigue en 100%.
- Pruebas: **122**.
- **F3 completada.** Próxima fase: **F4 — días, categorías y flujo de revisión**.

### 2026-11-26 — F3, sesión 2: edición, anulación e historial

- Cada mensaje muestra debajo sus gastos interpretados, con monto, categoría, etiqueta y estado.
- Editor de gasto: monto, concepto, categoría, etiqueta de “Otros”, fecha y motivo.
- Anulación con confirmación y motivo; el gasto no se borra y deja de contar.
- Historial visible dentro del editor.
- Migración v3: fecha de creación en categorías.
- Pruebas: **118** (7 nuevas de actualización, anulación, historial y categorías).
- Próximo paso: sesión 3 — sinónimos y abreviaturas del parser, cierre de F3 y merge.

### 2026-11-26 — F3, sesión 1: gastos persistidos

- Esquema v2: tablas `categorias` (5 sembradas), `gastos` y `gastos_historial`.
- El trigger de mensajes ahora permite cambiar **solo** `estado_parseo`; el texto sigue inmutable.
- Los gastos no se borran: trigger que obliga a anular.
- Conversión pura parser → gastos, con fecha local, moneda y confianza.
- Persistencia transaccional: si falla un gasto, no queda ninguno a medias.
- Al enviar un mensaje: primero se guarda, después se interpreta; si el parser falla, el mensaje no se pierde.
- Pruebas: **111** (12 nuevas).
- Próximo paso: sesión 2 — mostrar los gastos bajo cada mensaje y permitir editar/anular con historial.

### 2026-11-26 — F2 cerrada y nueva fase de UX/UI

- La prueba manual de F2 pasó: el chat guarda en modo avión y sobrevive a matar la app.
- Se corrigió el teclado en Android (edge-to-edge): `behavior="padding"` y `tabBarHideOnKeyboard`.
- **F2 completada.**
- Se creó **F8 — UX/UI y accesibilidad**, antes del endurecimiento. El antiguo F8 (endurecimiento y piloto) pasa a **F9**.
- F3 arranca: gastos estructurados.

### 2026-11-26 — F2: captura offline

- SQLite local con `expo-sqlite` y migraciones por `PRAGMA user_version`.
- Tabla `mensajes` con triggers que impiden `UPDATE` y `DELETE`: la inmutabilidad queda en la base, no solo en el código.
- `device_id` generado una vez y guardado en `meta`.
- Chat funcional con burbujas, hora local, envío, estado vacío y reintento ante error.
- Pruebas de datos con SQLite real en memoria (`better-sqlite3`): migraciones, triggers, orden, tildes y duplicados.
- Pruebas del proyecto: **99**.
- Pendiente: prueba manual en el teléfono (modo avión, 20 mensajes, matar la app y reabrir).
- Próxima fase: **F3 — gastos estructurados** (integrar el parser y permitir edición).

### 2026-11-20 — F1, sesión 6: evaluación final y cierre

- Reserva (50): estructura 100%, categorías 100%, montos 100%.
- Adversarios (27): estructura 88.9%, categorías 93.1%, montos 100%.
- Total (197): estructura 98.5%, categorías 99.2%, montos 100%.
- **Decisión: parser por reglas, local, sin IA externa.** Documento: `docs/DECISION_PARSER.md`.
- Tres fallos adversarios identificados y diferidos a F3: sinónimo “repuestos”, abreviatura “rep.” y cláusula sin monto.
- Umbrales de regresión fijados en `evaluacion-final.test.ts`.
- F1 cerrada; próxima fase: **F2 — captura offline**.

### 2026-11-20 — F1, sesión 5: categorías y confianza

- `clasificar.ts`: reglas por palabras clave con prioridad (reparación > insumo), confianza 0.95 en coincidencia y 0.6 en respaldo.
- Regla de **Otros + etiqueta** implementada: `2 kilos de arroz` → `otros` + `arroz`.
- Banderas de revisión por monto ausente, concepto vacío, segmentación dudosa, monto ambiguo y categoría dudosa.
- Medición en desarrollo: estructura 120/120, categorías 150/150.
- Pruebas del proyecto: **83**.
- Próximo paso: sesión 6 — medir reserva y adversarios, decidir enfoque y cerrar F1.

### 2026-11-20 — Decisiones de cuentas, suscripción y backups

- Retención escalonada: **7 diarios + 4 semanales + 12 mensuales + 3 manuales**.
- Backups generados en el **servidor**, no en el teléfono.
- Al vencer la suscripción: **bloqueo total** de la app; el login sigue para renovar y no se borran datos.
- Cuentas **creadas por el administrador**, asociadas a un correo y con autenticación obligatoria.
- **Un dispositivo por cuenta**, con la política del segundo teléfono aún por decidir.
- Pago fuera de alcance por ahora; activación manual.
- Diseño completo en `docs/CUENTAS_Y_BACKUPS.md`. F6 se parte en F6.1 y F6.2.

### 2026-11-20 — Modelo comercial: cuentas, suscripción y backups

- El proyecto deja de ser una app personal: se venderá por suscripción anual a varios clientes.
- Una cuenta por cliente, un usuario por cuenta; los datos se aíslan por cuenta en el servidor.
- Backup rotativo por cuenta: se conservan N copias y al agregar una nueva se elimina la más vieja.
- Impacto: F6 crece (cuentas + suscripción + backups + restauración). F1–F5 no cambian.
- Decisiones pendientes: retención y frecuencia de backups, política al vencer, pasarela de pago y método de autenticación.

### 2026-11-20 — F1, sesión 4: segmentación y concepto

- `parser.ts`: parte el mensaje por comas, punto y coma y “y”, une fragmentos sin monto (notas de voz), limpia concepto, detecta cantidad/unidad y equipo, y calcula el total cuando el precio es unitario.
- `medir-estructura.ts`: compara ítems, montos, conceptos, cantidades, unidades, equipos y bandera de revisión.
- Resultado en desarrollo: **120/120 (100%)**, otra vez un piso por compartir plantillas; la reserva sigue sin medir.
- Pruebas del proyecto: **68**.
- Próximo paso: sesión 5 — categorías (incluida la regla de Otros con etiqueta), confianza y banderas de revisión.

### 2026-11-20 — F1, sesión 3: extracción de montos

- `normalizar.ts`: minúsculas y sin tildes, conservando índices.
- `numeros.ts`: números en palabras (“dos mil quinientos”, “cuarenta y cinco mil”, “medio millón”).
- `monto.ts`: detección de montos con reglas para fechas, cantidades y precios unitarios.
- `medir-montos.ts`: medición por caso y por plantilla.
- Resultado en desarrollo: **120/120 (100%)**. Se toma como piso, no como prueba: el corpus de desarrollo comparte plantillas con las reglas. La prueba real es la reserva, al cierre.
- Pruebas del proyecto: **57**.
- Próximo paso: sesión 4 — segmentación, concepto, cantidad/unidad y equipo.

### 2026-11-20 — F1, sesión 2: corpus completo

- Se agregó a `WORKFLOW.md` la regla de **pruebas obligatorias** para todo cambio de dominio.
- El CI ahora corre en **cada push, de cualquier rama**, no solo en `main`.
- Generador reproducible (`scripts/generar-corpus.mjs`, semilla fija) con 11 plantillas.
- Corpus: 120 casos de desarrollo + 50 de reserva, con vocabulario distinto en la reserva.
- 11 pruebas de integridad del corpus (ids, textos, montos, categorías, Otros con etiqueta, revisión).
- Total de pruebas del proyecto: 27.
- Próximo paso: sesión 3 — normalización y extracción de monto.

### 2026-11-20 — F1, sesión 1: contrato y casos adversarios

- Se creó la rama `feat/f1-parser`.
- Contrato del parser definido en `src/domain/parser/types.ts` (borradores, confianza por campo, motivos de revisión).
- Regla de **Otros + etiqueta** incorporada al contrato y a la memoria.
- 27 casos adversarios escritos a mano en `corpus-adversarios.ts` (montos en palabras, decimales, fechas, multi-ítem, voz, “otros”…).
- Próximo paso: sesión 2 — generar corpus de desarrollo y de reserva.

### 2026-11-20 — Nombre definitivo y GitHub

- Se validó la app en el teléfono real: abre y navega correctamente.
- Se definió el nombre **GestCampo** (libre en Google Play) y se aplicó en `app.json`, `package.json`, README, configuración y memoria.
- Identificadores fijados: slug `gestcampo`, scheme `gestcampo`, package `com.gestcampo.app`.
- Repositorio creado en GitHub: `JuanPE-PNG/gestcampo` (privado), vía SSH.
- CI configurado: `.github/workflows/verify.yml` corre typecheck, lint y pruebas en cada push y PR.
- Próximo paso: arrancar **F1 — spike del parser** con datos sintéticos.

### 2026-11-18 — Inicio del proyecto (F0)

- Se creó el repositorio con Expo SDK 58, TypeScript y `expo-router`.
- Se limpió el scaffold de ejemplo y se dejó la estructura propia.
- Se definieron tokens visuales y las 4 pantallas base.
- Se implementaron tipos del dominio y la utilidad de dinero con pruebas.
- Se escribieron `docs/PROJECT_MEMORY.md` y `docs/WORKFLOW.md`.
- `npm run verify` en verde (typecheck, lint y 16 pruebas).
- Bundle Android validado con `expo export`.
- Próximo paso: probar en el teléfono real y arrancar F1 (spike del parser con datos sintéticos).
