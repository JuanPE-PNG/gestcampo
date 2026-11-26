import type { BaseDatos } from './tipos';

const CLAVE_DEVICE_ID = 'device_id';

/**
 * Devuelve el identificador de este teléfono, creándolo la primera vez.
 * El generador se pasa por parámetro para poder probarlo sin Expo.
 */
export async function obtenerDeviceId(
  db: BaseDatos,
  generar: () => string,
): Promise<string> {
  const fila = await db.getFirstAsync<{ valor: string }>(
    'SELECT valor FROM meta WHERE clave = ?',
    [CLAVE_DEVICE_ID],
  );

  if (fila?.valor) return fila.valor;

  const id = generar();
  await db.runAsync('INSERT INTO meta (clave, valor) VALUES (?, ?)', [
    CLAVE_DEVICE_ID,
    id,
  ]);
  return id;
}
