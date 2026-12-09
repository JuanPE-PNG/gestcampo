import type { BaseDatos, Parametro } from './tipos';

type FilaRemota = Record<string, unknown>;

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor : String(valor ?? '');
}

function textoONull(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  return typeof valor === 'string' ? valor : String(valor);
}

function numero(valor: unknown): number {
  const convertido = Number(valor);
  return Number.isFinite(convertido) ? convertido : 0;
}

function numeroONull(valor: unknown): number | null {
  if (valor === null || valor === undefined) return null;
  const convertido = Number(valor);
  return Number.isFinite(convertido) ? convertido : null;
}

function booleano(valor: unknown): boolean {
  return valor === true || valor === 1 || valor === 'true';
}

export async function aplicarCategoriasRemotas(
  db: BaseDatos,
  filas: FilaRemota[],
): Promise<void> {
  for (const fila of filas) {
    await db.runAsync(
      `INSERT INTO categorias (id, nombre, orden, es_respaldo, creado_en)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         nombre = excluded.nombre,
         orden = excluded.orden,
         es_respaldo = excluded.es_respaldo`,
      [
        texto(fila.id),
        texto(fila.nombre),
        numero(fila.orden),
        booleano(fila.es_respaldo) ? 1 : 0,
        textoONull(fila.creado_en) ?? '',
      ],
    );
  }
}

export async function aplicarMensajesRemotos(
  db: BaseDatos,
  filas: FilaRemota[],
): Promise<void> {
  for (const fila of filas) {
    await db.runAsync(
      `INSERT OR IGNORE INTO mensajes (
         id, device_id, creado_en, tipo, texto, audio_uri, estado_parseo
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        texto(fila.id),
        texto(fila.device_id),
        texto(fila.creado_en),
        fila.tipo === 'audio' ? 'audio' : 'texto',
        texto(fila.texto),
        textoONull(fila.audio_uri),
        texto(fila.estado_parseo) || 'pendiente',
      ],
    );
  }
}

export async function aplicarGastosRemotos(
  db: BaseDatos,
  filas: FilaRemota[],
): Promise<void> {
  for (const fila of filas) {
    const valores: Parametro[] = [
      texto(fila.id),
      texto(fila.mensaje_id),
      texto(fila.fecha),
      texto(fila.creado_en),
      texto(fila.actualizado_en),
      numeroONull(fila.monto_menor),
      texto(fila.moneda) || 'COP',
      texto(fila.concepto),
      textoONull(fila.categoria_id),
      textoONull(fila.etiqueta),
      textoONull(fila.equipo),
      numeroONull(fila.cantidad),
      textoONull(fila.unidad),
      textoONull(fila.nota),
      texto(fila.estado_ciclo) || 'propuesto',
      'sincronizado',
      numero(fila.confianza_monto),
      numero(fila.confianza_concepto),
      numero(fila.confianza_categoria),
      numero(fila.version) || 1,
    ];

    await db.runAsync(
      `INSERT INTO gastos (
         id, mensaje_id, fecha, creado_en, actualizado_en, monto_menor,
         moneda, concepto, categoria_id, etiqueta, equipo, cantidad, unidad,
         nota, estado_ciclo, estado_sync, confianza_monto, confianza_concepto,
         confianza_categoria, version
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         mensaje_id = excluded.mensaje_id,
         fecha = excluded.fecha,
         creado_en = excluded.creado_en,
         actualizado_en = excluded.actualizado_en,
         monto_menor = excluded.monto_menor,
         moneda = excluded.moneda,
         concepto = excluded.concepto,
         categoria_id = excluded.categoria_id,
         etiqueta = excluded.etiqueta,
         equipo = excluded.equipo,
         cantidad = excluded.cantidad,
         unidad = excluded.unidad,
         nota = excluded.nota,
         estado_ciclo = excluded.estado_ciclo,
         estado_sync = 'sincronizado',
         confianza_monto = excluded.confianza_monto,
         confianza_concepto = excluded.confianza_concepto,
         confianza_categoria = excluded.confianza_categoria,
         version = excluded.version
       WHERE excluded.version >= gastos.version`,
      valores,
    );
  }
}

export async function aplicarHistorialRemoto(
  db: BaseDatos,
  filas: FilaRemota[],
): Promise<void> {
  for (const fila of filas) {
    await db.runAsync(
      `INSERT OR IGNORE INTO gastos_historial (
         id, gasto_id, campo, valor_anterior, valor_nuevo, motivo, creado_en
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        texto(fila.id),
        texto(fila.gasto_id),
        texto(fila.campo),
        textoONull(fila.valor_anterior),
        textoONull(fila.valor_nuevo),
        textoONull(fila.motivo),
        texto(fila.creado_en),
      ],
    );
  }
}

/** Elimina categorías locales que ya no existen en el servidor. */
export async function eliminarCategoriasAusentes(
  db: BaseDatos,
  ids: string[],
): Promise<void> {
  if (ids.length === 0) return;

  const marcadores = ids.map(() => '?').join(', ');
  await db.runAsync(
    `DELETE FROM categorias
     WHERE id NOT IN (${marcadores}) AND id <> 'otros'`,
    ids,
  );
}
