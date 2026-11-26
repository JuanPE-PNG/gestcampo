/**
 * Migraciones del esquema local.
 *
 * Cada migración se aplica una sola vez y sube `PRAGMA user_version`.
 * Nunca se edita una migración ya publicada: se agrega una nueva.
 */

import type { BaseDatos } from './tipos';

type Migracion = (db: BaseDatos) => Promise<void>;

const MIGRACIONES: Migracion[] = [
  async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS meta (
        clave TEXT PRIMARY KEY NOT NULL,
        valor TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS mensajes (
        id TEXT PRIMARY KEY NOT NULL,
        device_id TEXT NOT NULL,
        creado_en TEXT NOT NULL,
        tipo TEXT NOT NULL CHECK (tipo IN ('texto', 'audio')),
        texto TEXT NOT NULL,
        audio_uri TEXT,
        estado_parseo TEXT NOT NULL DEFAULT 'pendiente'
          CHECK (estado_parseo IN ('pendiente', 'interpretado', 'con_error'))
      );

      CREATE INDEX IF NOT EXISTS idx_mensajes_creado_en
        ON mensajes (creado_en DESC);

      CREATE TRIGGER IF NOT EXISTS mensajes_no_update
      BEFORE UPDATE ON mensajes
      BEGIN
        SELECT RAISE(ABORT, 'los mensajes son inmutables');
      END;

      CREATE TRIGGER IF NOT EXISTS mensajes_no_delete
      BEFORE DELETE ON mensajes
      BEGIN
        SELECT RAISE(ABORT, 'los mensajes son inmutables');
      END;
    `);
  },
];

export const VERSION_ESQUEMA = MIGRACIONES.length;

export async function migrar(db: BaseDatos): Promise<void> {
  const fila = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version',
  );
  const versionActual = fila?.user_version ?? 0;

  for (let i = versionActual; i < MIGRACIONES.length; i++) {
    await MIGRACIONES[i](db);
    await db.execAsync(`PRAGMA user_version = ${i + 1}`);
  }
}
