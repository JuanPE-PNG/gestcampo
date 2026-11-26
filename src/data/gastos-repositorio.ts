import type { Gasto } from '@/domain/types';

import type { BaseDatos } from './tipos';

type FilaGasto = {
  id: string;
  mensaje_id: string;
  fecha: string;
  creado_en: string;
  actualizado_en: string;
  monto_menor: number | null;
  moneda: string;
  concepto: string;
  categoria_id: string | null;
  etiqueta: string | null;
  equipo: string | null;
  cantidad: number | null;
  unidad: string | null;
  nota: string | null;
  estado_ciclo: string;
  estado_sync: string;
  confianza_monto: number;
  confianza_concepto: number;
  confianza_categoria: number;
  version: number;
};

function aGasto(fila: FilaGasto): Gasto {
  return {
    id: fila.id,
    mensajeId: fila.mensaje_id,
    fecha: fila.fecha,
    creadoEn: fila.creado_en,
    actualizadoEn: fila.actualizado_en,
    montoMenor: fila.monto_menor,
    moneda: fila.moneda,
    concepto: fila.concepto,
    categoriaId: fila.categoria_id,
    etiqueta: fila.etiqueta,
    equipo: fila.equipo,
    cantidad: fila.cantidad,
    unidad: fila.unidad,
    nota: fila.nota,
    confianza: {
      monto: fila.confianza_monto,
      concepto: fila.confianza_concepto,
      categoria: fila.confianza_categoria,
    },
    estadoCiclo:
      fila.estado_ciclo === 'revisado' || fila.estado_ciclo === 'anulado'
        ? fila.estado_ciclo
        : 'propuesto',
    estadoSync:
      fila.estado_sync === 'en_cola' ||
      fila.estado_sync === 'sincronizado' ||
      fila.estado_sync === 'error'
        ? fila.estado_sync
        : 'local',
    version: fila.version,
  };
}

export async function insertarGasto(
  db: BaseDatos,
  gasto: Gasto,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO gastos (
       id, mensaje_id, fecha, creado_en, actualizado_en, monto_menor, moneda,
       concepto, categoria_id, etiqueta, equipo, cantidad, unidad, nota,
       estado_ciclo, estado_sync, confianza_monto, confianza_concepto,
       confianza_categoria, version
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      gasto.id,
      gasto.mensajeId,
      gasto.fecha,
      gasto.creadoEn,
      gasto.actualizadoEn,
      gasto.montoMenor,
      gasto.moneda,
      gasto.concepto,
      gasto.categoriaId,
      gasto.etiqueta,
      gasto.equipo,
      gasto.cantidad,
      gasto.unidad,
      gasto.nota,
      gasto.estadoCiclo,
      gasto.estadoSync,
      gasto.confianza.monto,
      gasto.confianza.concepto,
      gasto.confianza.categoria,
      gasto.version,
    ],
  );
}

/**
 * Inserta todos los gastos de un mensaje en una sola transacción.
 * Si uno falla, no queda ninguno a medias.
 */
export async function insertarGastos(
  db: BaseDatos,
  gastos: Gasto[],
): Promise<void> {
  if (gastos.length === 0) return;

  await db.execAsync('BEGIN');
  try {
    for (const gasto of gastos) {
      await insertarGasto(db, gasto);
    }
    await db.execAsync('COMMIT');
  } catch (error) {
    await db.execAsync('ROLLBACK');
    throw error;
  }
}

export async function listarGastosPorMensaje(
  db: BaseDatos,
  mensajeId: string,
): Promise<Gasto[]> {
  const filas = await db.getAllAsync<FilaGasto>(
    `SELECT *
     FROM gastos
     WHERE mensaje_id = ?
     ORDER BY creado_en ASC, rowid ASC`,
    [mensajeId],
  );

  return filas.map(aGasto);
}

export async function contarGastos(db: BaseDatos): Promise<number> {
  const fila = await db.getFirstAsync<{ total: number }>(
    'SELECT COUNT(*) AS total FROM gastos',
  );
  return fila?.total ?? 0;
}
