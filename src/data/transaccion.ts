import type { BaseDatos } from './tipos';

/** Ejecuta varias operaciones en una transacción; revierte todo si falla. */
export async function enTransaccion<T>(
  db: BaseDatos,
  operacion: () => Promise<T>,
): Promise<T> {
  await db.execAsync('BEGIN');
  try {
    const resultado = await operacion();
    await db.execAsync('COMMIT');
    return resultado;
  } catch (error) {
    await db.execAsync('ROLLBACK');
    throw error;
  }
}
