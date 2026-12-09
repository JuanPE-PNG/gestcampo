import type { BaseDatos } from '@/data/tipos';

import type { FilaSync } from '@/sync/mapeo';

export type EntidadSync = 'mensaje' | 'gasto' | 'categoria' | 'historial';
export type TipoOperacion = 'insert' | 'update' | 'delete';

export type OperacionSync = {
  id: string;
  entidad: EntidadSync;
  entidadId: string;
  tipo: TipoOperacion;
  payload: FilaSync;
  creadoEn: string;
  estado: 'pendiente' | 'error';
  intentos: number;
  error: string | null;
};

type FilaOutbox = {
  id: string;
  entidad: EntidadSync;
  entidad_id: string;
  tipo: TipoOperacion;
  payload: string;
  creado_en: string;
  estado: 'pendiente' | 'error';
  intentos: number;
  error: string | null;
};

function aOperacion(fila: FilaOutbox): OperacionSync {
  return {
    id: fila.id,
    entidad: fila.entidad,
    entidadId: fila.entidad_id,
    tipo: fila.tipo,
    payload: JSON.parse(fila.payload) as FilaSync,
    creadoEn: fila.creado_en,
    estado: fila.estado,
    intentos: fila.intentos,
    error: fila.error,
  };
}

export async function encolar(
  db: BaseDatos,
  operacion: {
    entidad: EntidadSync;
    entidadId: string;
    tipo: TipoOperacion;
    payload: FilaSync;
  },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO outbox (entidad, entidad_id, tipo, payload)
     VALUES (?, ?, ?, ?)`,
    [
      operacion.entidad,
      operacion.entidadId,
      operacion.tipo,
      JSON.stringify(operacion.payload),
    ],
  );
}

export async function listarPendientes(
  db: BaseDatos,
): Promise<OperacionSync[]> {
  const filas = await db.getAllAsync<FilaOutbox>(
    `SELECT id, entidad, entidad_id, tipo, payload, creado_en, estado,
            intentos, error
     FROM outbox
     ORDER BY creado_en ASC, rowid ASC`,
  );

  return filas.map(aOperacion);
}

export async function eliminarOperacion(
  db: BaseDatos,
  id: string,
): Promise<void> {
  await db.runAsync('DELETE FROM outbox WHERE id = ?', [id]);
}

export async function marcarError(
  db: BaseDatos,
  id: string,
  error: string,
): Promise<void> {
  await db.runAsync(
    `UPDATE outbox
     SET estado = 'error', intentos = intentos + 1, error = ?
     WHERE id = ?`,
    [error, id],
  );
}

export async function contarPendientes(db: BaseDatos): Promise<number> {
  const fila = await db.getFirstAsync<{ total: number }>(
    'SELECT COUNT(*) AS total FROM outbox',
  );
  return fila?.total ?? 0;
}

/** Encola una fila local completa. Se usa en el backfill inicial. */
export async function encolarFilaLocal(
  db: BaseDatos,
  entidad: EntidadSync,
  payload: FilaSync,
): Promise<void> {
  await encolar(db, {
    entidad,
    entidadId: String(payload.id),
    tipo: 'insert',
    payload,
  });
}
