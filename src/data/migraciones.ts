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

  async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS categorias (
        id TEXT PRIMARY KEY NOT NULL,
        nombre TEXT NOT NULL,
        orden INTEGER NOT NULL,
        es_respaldo INTEGER NOT NULL DEFAULT 0
      );

      INSERT OR IGNORE INTO categorias (id, nombre, orden, es_respaldo) VALUES
        ('insumos', 'Insumos', 1, 0),
        ('reparacion-maquinaria', 'Reparación de maquinaria', 2, 0),
        ('reparacion-instrumental', 'Reparación de instrumental', 3, 0),
        ('insumos-plantacion', 'Insumos de plantación', 4, 0),
        ('otros', 'Otros', 5, 1);

      CREATE TABLE IF NOT EXISTS gastos (
        id TEXT PRIMARY KEY NOT NULL,
        mensaje_id TEXT NOT NULL REFERENCES mensajes(id),
        fecha TEXT NOT NULL,
        creado_en TEXT NOT NULL,
        actualizado_en TEXT NOT NULL,
        monto_menor INTEGER,
        moneda TEXT NOT NULL,
        concepto TEXT NOT NULL,
        categoria_id TEXT REFERENCES categorias(id),
        etiqueta TEXT,
        equipo TEXT,
        cantidad REAL,
        unidad TEXT,
        nota TEXT,
        estado_ciclo TEXT NOT NULL DEFAULT 'propuesto'
          CHECK (estado_ciclo IN ('propuesto', 'revisado', 'anulado')),
        estado_sync TEXT NOT NULL DEFAULT 'local'
          CHECK (estado_sync IN ('local', 'en_cola', 'sincronizado', 'error')),
        confianza_monto REAL NOT NULL DEFAULT 0,
        confianza_concepto REAL NOT NULL DEFAULT 0,
        confianza_categoria REAL NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1
      );

      CREATE INDEX IF NOT EXISTS idx_gastos_mensaje ON gastos (mensaje_id);
      CREATE INDEX IF NOT EXISTS idx_gastos_fecha ON gastos (fecha);

      CREATE TABLE IF NOT EXISTS gastos_historial (
        id TEXT PRIMARY KEY NOT NULL,
        gasto_id TEXT NOT NULL REFERENCES gastos(id),
        campo TEXT NOT NULL,
        valor_anterior TEXT,
        valor_nuevo TEXT,
        motivo TEXT,
        creado_en TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_historial_gasto
        ON gastos_historial (gasto_id);

      CREATE TRIGGER IF NOT EXISTS gastos_no_delete
      BEFORE DELETE ON gastos
      BEGIN
        SELECT RAISE(ABORT, 'los gastos se anulan, no se borran');
      END;

      DROP TRIGGER IF EXISTS mensajes_no_update;

      CREATE TRIGGER mensajes_no_update
      BEFORE UPDATE ON mensajes
      WHEN NOT (
        OLD.id IS NEW.id AND
        OLD.device_id IS NEW.device_id AND
        OLD.creado_en IS NEW.creado_en AND
        OLD.tipo IS NEW.tipo AND
        OLD.texto IS NEW.texto AND
        OLD.audio_uri IS NEW.audio_uri
      )
      BEGIN
        SELECT RAISE(ABORT, 'los mensajes son inmutables');
      END;
    `);
  },

  async (db) => {
    await db.execAsync(`
      ALTER TABLE categorias ADD COLUMN creado_en TEXT;

      UPDATE categorias
      SET creado_en = '2026-01-01T00:00:00.000Z'
      WHERE creado_en IS NULL;
    `);
  },

  async (db) => {
    await db.execAsync(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_categorias_nombre
        ON categorias (nombre COLLATE NOCASE);
    `);
  },

  async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS outbox (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        entidad TEXT NOT NULL
          CHECK (entidad IN ('mensaje', 'gasto', 'categoria', 'historial')),
        entidad_id TEXT NOT NULL,
        tipo TEXT NOT NULL
          CHECK (tipo IN ('insert', 'update', 'delete')),
        payload TEXT NOT NULL,
        creado_en TEXT NOT NULL
          DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        estado TEXT NOT NULL DEFAULT 'pendiente'
          CHECK (estado IN ('pendiente', 'error')),
        intentos INTEGER NOT NULL DEFAULT 0,
        error TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_outbox_pendientes
        ON outbox (estado, creado_en);
    `);
  },

  async (db) => {
    // F7: la transcripción de una nota de voz es una interpretación, no el
    // mensaje. El audio y el texto original siguen inmutables; esto se puede
    // volver a escribir si se reintenta la transcripción.
    await db.execAsync(`
      ALTER TABLE mensajes ADD COLUMN transcripcion TEXT;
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
