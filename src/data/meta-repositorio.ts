import type { BaseDatos } from './tipos';

/** Lee un valor de la tabla de metadatos local. */
export async function obtenerMeta(
  db: BaseDatos,
  clave: string,
): Promise<string | null> {
  const fila = await db.getFirstAsync<{ valor: string }>(
    'SELECT valor FROM meta WHERE clave = ?',
    [clave],
  );
  return fila?.valor ?? null;
}

/** Crea o reemplaza un valor de metadatos. */
export async function guardarMeta(
  db: BaseDatos,
  clave: string,
  valor: string,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO meta (clave, valor) VALUES (?, ?)
     ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor`,
    [clave, valor],
  );
}
