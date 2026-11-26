import * as SQLite from 'expo-sqlite';

import { DB_NAME } from '@/config';

import { migrar } from './migraciones';
import type { BaseDatos, Parametro } from './tipos';

class BaseDatosExpo implements BaseDatos {
  constructor(private readonly db: SQLite.SQLiteDatabase) {}

  execAsync(sql: string): Promise<void> {
    return this.db.execAsync(sql);
  }

  runAsync(sql: string, params: Parametro[] = []): Promise<unknown> {
    return this.db.runAsync(sql, params);
  }

  getAllAsync<T>(sql: string, params: Parametro[] = []): Promise<T[]> {
    return this.db.getAllAsync<T>(sql, params);
  }

  getFirstAsync<T>(sql: string, params: Parametro[] = []): Promise<T | null> {
    return this.db.getFirstAsync<T>(sql, params);
  }
}

let conexion: Promise<BaseDatos> | null = null;

async function abrir(): Promise<BaseDatos> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const base = new BaseDatosExpo(db);
  await migrar(base);
  return base;
}

/** Conexión única a la base local. */
export function getDb(): Promise<BaseDatos> {
  conexion ??= abrir();
  return conexion;
}
