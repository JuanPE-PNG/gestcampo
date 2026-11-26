import type { Categoria } from '@/domain/types';

import type { BaseDatos } from './tipos';
import { enTransaccion } from './transaccion';

type FilaCategoria = {
  id: string;
  nombre: string;
  orden: number;
  es_respaldo: number;
  creado_en: string | null;
};

export async function listarCategorias(db: BaseDatos): Promise<Categoria[]> {
  const filas = await db.getAllAsync<FilaCategoria>(
    `SELECT id, nombre, orden, es_respaldo, creado_en
     FROM categorias
     ORDER BY orden ASC, nombre ASC`,
  );

  return filas.map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    orden: fila.orden,
    esRespaldo: fila.es_respaldo === 1,
    creadoEn: fila.creado_en ?? '',
  }));
}

export async function siguienteOrden(db: BaseDatos): Promise<number> {
  const fila = await db.getFirstAsync<{ siguiente: number }>(
    'SELECT COALESCE(MAX(orden), 0) + 1 AS siguiente FROM categorias',
  );
  return fila?.siguiente ?? 1;
}

export async function insertarCategoria(
  db: BaseDatos,
  categoria: Categoria,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO categorias (id, nombre, orden, es_respaldo, creado_en)
     VALUES (?, ?, ?, ?, ?)`,
    [
      categoria.id,
      categoria.nombre,
      categoria.orden,
      categoria.esRespaldo ? 1 : 0,
      categoria.creadoEn,
    ],
  );
}

export async function renombrarCategoria(
  db: BaseDatos,
  categoriaId: string,
  nombre: string,
): Promise<void> {
  await db.runAsync('UPDATE categorias SET nombre = ? WHERE id = ?', [
    nombre,
    categoriaId,
  ]);
}

/**
 * Elimina una categoría y mueve sus gastos a “Otros”.
 * Si el gasto no tenía etiqueta, la etiqueta pasa a ser el nombre de la
 * categoría eliminada, para no perder el contexto.
 */
export async function eliminarCategoria(
  db: BaseDatos,
  categoriaId: string,
): Promise<void> {
  const fila = await db.getFirstAsync<{
    nombre: string;
    es_respaldo: number;
  }>('SELECT nombre, es_respaldo FROM categorias WHERE id = ?', [categoriaId]);

  if (!fila) return;
  if (fila.es_respaldo === 1) {
    throw new Error('La categoría “Otros” no se puede eliminar.');
  }

  await enTransaccion(db, async () => {
    await db.runAsync(
      `UPDATE gastos
       SET categoria_id = 'otros', etiqueta = COALESCE(etiqueta, ?)
       WHERE categoria_id = ?`,
      [fila.nombre, categoriaId],
    );

    await db.runAsync('DELETE FROM categorias WHERE id = ?', [categoriaId]);
  });
}
