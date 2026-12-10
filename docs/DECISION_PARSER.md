# Decisión del parser — cierre de F1

> Fecha: 2026-11-20
> Estado: **F1 cerrada**. La decisión rige F3.

---

## 1. La pregunta

¿Se puede convertir un mensaje escrito como en WhatsApp en gastos confiables, sin formularios y sin internet?

## 2. Método

- **120 casos de desarrollo**, usados para escribir las reglas.
- **50 casos de reserva**, con vocabulario distinto, medidos por primera vez al cierre.
- **27 casos adversarios**, escritos a mano antes del motor y medidos por primera vez al cierre.
- Se midió estructura (ítems, monto, concepto, cantidad, unidad, equipo, revisión), categoría y montos por separado.

Los umbrales de aceptación eran: montos ≥ 85%, segmentación ≥ 80%, concepto ≥ 75%, categorías ≥ 70%, cero montos errados sin marcar.

## 3. Resultados

| Corpus | Casos | Estructura | Categorías (ítems) | Montos |
|---|---|---|---|---|
| Desarrollo | 120 | 120/120 (100%) | 150/150 (100%) | 120/120 (100%) |
| Reserva | 50 | 50/50 (100%) | 62/62 (100%) | 50/50 (100%) |
| Adversarios | 27 | 24/27 (88.9%) | 27/29 (93.1%) | 27/27 (100%) |
| **Total** | **197** | **194/197 (98.5%)** | **239/241 (99.2%)** | **197/197 (100%)** |

El 100% de desarrollo es un piso esperable: comparte plantillas con las reglas. El dato que importa es la **reserva con vocabulario nuevo: 100%**. Eso indica que el motor generaliza la estructura, no solo las palabras.

**Ningún monto salió mal.** Los 197 casos acertaron los montos, incluidos los escritos en palabras y los precios unitarios.

## 4. Los tres fallos

| Caso | Qué pasó | Causa |
|---|---|---|
| `repuestos para la motosierra medio millón` | Categoría `otros` en vez de reparación de maquinaria | Falta el sinónimo “repuestos” |
| `rep. bomba agua 120.000` | Categoría `otros` en vez de reparación de maquinaria | Falta expandir la abreviatura “rep.” |
| `aceite 45.000 y filtro` | 1 ítem en vez de 2; no marcó revisión | Un fragmento sin monto después de un separador se fusionó con el anterior |

Ninguno es un problema de arquitectura: dos son vocabulario y uno es un caso límite de segmentación.

**No se corrigieron en F1 a propósito**, para no contaminar la línea base. Se resuelven en F3, donde el vocabulario pasa a ser configurable por el usuario y aprendido de las correcciones.

**Corregidos en F3** (ver §9).

## 5. Decisión

**Se adopta el parser por reglas, local, sin servicios externos.**

Razones:

1. Acierta el 100% de los montos, que es lo que no se puede permitir fallar.
2. Generaliza a vocabulario nuevo sin reentrenar.
3. Funciona sin internet, en el teléfono y sin costo por mensaje.
4. Es determinista: el mismo mensaje produce siempre el mismo resultado.
5. Es explicable: cuando duda, se puede mostrar exactamente qué regla falló.

**No se usa un modelo de lenguaje en la v1.** Queda como plan B si en el piloto real la precisión cae por debajo de los umbrales, y en ese caso solo como ayuda al sincronizar, nunca como requisito para capturar.

## 6. Qué hereda F3

- **Sinónimos y abreviaturas**: “rep.” → “reparación”, “repuestos” → reparación de maquinaria. Se cargan como reglas y se amplían con cada corrección del usuario.
- **Cláusula sin monto**: `aceite 45.000 y filtro` debe producir dos ítems; el segundo queda pendiente con monto nulo.
- **Categorías desde la base**: el clasificador del spike usa cinco fijas; en F3 las categorías las define el usuario y las reglas apuntan a sus ids.
- **Confianza**: los valores por campo alimentan la pantalla de revisión de F4.
- **Regla de Otros + etiqueta**: confirmada; se mantiene.
- **Corpus**: queda como suite de regresión permanente. Los mensajes reales que aparezcan en el piloto se agregan anonimizados.

## 7. Umbrales de regresión

Quedan escritos en `evaluacion-final.test.ts`:

| Métrica | Umbral |
|---|---|
| Reserva: estructura | ≥ 95% |
| Reserva: categorías | ≥ 95% |
| Reserva: montos | ≥ 95% |
| Adversarios: estructura | ≥ 85% |
| Adversarios: categorías | ≥ 90% |
| Adversarios: montos | ≥ 90% |

Si un cambio futuro baja cualquiera de estos números, el CI falla.

## 8. Riesgos

- **El corpus es sintético.** El vocabulario real será más amplio y desordenado. Mitigación: reglas aprendidas, revisión asistida y medición durante el piloto.
- **El 100% de desarrollo puede engañar.** Por eso la decisión se apoya en la reserva y los adversarios, no en el desarrollo.
- **Las reglas pueden crecer sin control.** Cada sinónimo nuevo debe venir con su caso de prueba.

## 9. Actualización F3 (2026-11-26)

En F3 se corrigieron los tres fallos que dejó la evaluación de F1:

1. **“repuestos”** se agregó como sinónimo de reparación de maquinaria.
2. **Abreviaturas** “rep.”, “repa”, “repar” y “mant.” se normalizan a reparación antes de clasificar.
3. Una **cláusula sin monto después de un separador** ahora crea un gasto aparte con monto nulo: `aceite 45.000 y filtro` produce dos gastos.

Re-medición después de los cambios:

| Corpus | Estructura | Categorías | Montos |
|---|---|---|---|
| Reserva (50) | 100% | 100% | 100% |
| Adversarios (27) | **100%** | **100%** | **100%** |

`evaluacion-final.test.ts` ahora exige **cero fallos** en los adversarios, además de los umbrales anteriores.

**Nota metodológica:** esos tres casos dejaron de ser ciegos al usarse para corregir, tal como estaba previsto en §6. La reserva sigue siendo el conjunto no contaminado.

## 10. Actualización 2026-12-09 — mensajes sin gasto y precio unitario implícito

Dos correcciones de comportamiento, sin cambiar la arquitectura:

### 10.1 Mensajes que no son un gasto

Un mensaje compuesto solo por saludos, cortesías o relleno devuelve **cero gastos**:

| Mensaje | Antes | Ahora |
|---|---|---|
| `Hola` | 1 gasto sin monto y sin concepto | sin gastos |
| `Buenas tardes` | 1 gasto "tardes" | sin gastos |
| `Gracias` | 1 gasto "gracias" | sin gastos |
| `ok, listo` | 1 gasto "ok listo" | sin gastos |

La regla solo aplica cuando el mensaje **no trae ningún monto**. Una cosa concreta sin monto sigue creando su gasto pendiente (`filtro de aceite`, `revisar la bomba de agua`), y una cláusula sin monto dentro de un mensaje con montos sigue funcionando (`aceite 45.000 y filtro`).

### 10.2 Cantidad y total

- El número inicial puede acompañar a un sustantivo que no sea una unidad conocida: `1231 alfileres a mil pesos` → un solo gasto, cantidad 1231, total **1.000**.
- **`a <monto>` es el total**, no el precio unitario: `12 galones de leche a 500 mil` → 500.000, no 6.000.000.
- Solo se multiplica cuando el mensaje lo dice explícito con `c/u` o `cada uno`: `3 rollos a 29.000 c/u` → 87.000.
- Regla del dueño (2026-12-10): ante la duda, **el total**. Un precio unitario mal leído se multiplica por la cantidad y rompe el día.

**Límite conocido:** la cantidad escrita en palabras no se reconoce. `mil alfileres a 1000` sigue produciendo dos gastos. Queda anotado como deuda.

### 10.3 Regresión

El corpus completo (197 casos) sigue en 100% en estructura, categorías y montos. Se agregaron 13 pruebas: 10 del parser (6 de mensajes sin gasto, 2 de cantidad × precio unitario y 2 de que lo concreto siga registrándose) y 3 de detección de montos (el caso nuevo y las dos comprobaciones de precio unitario).

### 10.4 Corrección 2026-12-10

La primera versión de §10.2 multiplicaba cuando el monto venía después de una `a`. Estaba mal: `12 galones de leche a 500 mil` daba 6.000.000. Ahora la multiplicación exige `c/u` o `cada uno`; la `a` solo separa la cantidad del total. Tres pruebas nuevas cubren el caso de los galones, el total con `a` y la multiplicación explícita.
