/**
 * Contrato mínimo de base de datos.
 *
 * La app usa una implementación sobre expo-sqlite; las pruebas usan SQLite
 * real en memoria. El repositorio no sabe cuál está debajo.
 */

export type Parametro = string | number | null;

export interface BaseDatos {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: Parametro[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params?: Parametro[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: Parametro[]): Promise<T | null>;
}
