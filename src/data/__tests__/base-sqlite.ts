import Database from 'better-sqlite3';

import type { BaseDatos } from '../tipos';

/**
 * Base de datos SQLite real en memoria para las pruebas.
 * Usa better-sqlite3 (Node) en lugar de expo-sqlite (móvil), pero ejecuta
 * exactamente el mismo SQL que la app.
 */
export function crearBaseDePrueba(): BaseDatos {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');

  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params = []) {
      return db.prepare(sql).run(...params);
    },
    async getAllAsync<T>(sql: string, params = []) {
      return db.prepare(sql).all(...params) as T[];
    },
    async getFirstAsync<T>(sql: string, params = []) {
      return (db.prepare(sql).get(...params) as T | undefined) ?? null;
    },
  };
}
