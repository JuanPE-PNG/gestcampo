import type { Categoria, Gasto } from '@/domain/types';
import { categoriaAFila, gastoAFila } from '@/sync/mapeo';

import { listarGastosPorCategoria } from './gastos-repositorio';
import { encolar } from './outbox-repositorio';
import type { BaseDatos } from './tipos';
import { enTransaccion } from './transaccion';

type FilaCategoria = {
  id: string;
  nombre: string;
  orden: number;
  es_respaldo: number;
  creado_en: string | null;
};

function aCategoria(fila: FilaCategoria): Categoria {
  return {
    id: fila.id,
    nombre: fila.nombre,
    orden: fila.orden,
    esRespaldo: fila.es_respaldo === 1,
    creadoEn: fila.creado_en ?? '',
  };
}

export async function listarCategorias(db: BaseDatos): Promise<Categoria[]> {
  const filas = await db.getAllAsync<FilaCategoria>(
    `SELECT id, nombre, orden, es_respaldo, creado_en
     FROM categorias
     ORDER BY orden ASC, nombre ASC`,
  );

  return filas.map(aCategoria);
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

  await encolar(db, {
    entidad: 'categoria',
    entidadId: categoria.id,
    tipo: 'insert',
    payload: categoriaAFila(categoria),
  });
}

export async function renombrarCategoria(
  db: BaseDatos,
  categoriaId: string,
  nombre: string,
): Promise<void> {
  const fila = await db.getFirstAsync<FilaCategoria>(
    `SELECT id, nombre, orden, es_respaldo, creado_en
     FROM categorias WHERE id = ?`,
    [categoriaId],
  );

  if (!fila) return;

  await db.runAsync('UPDATE categorias SET nombre = ? WHERE id = ?', [
    nombre,
    categoriaId,
  ]);

  await encolar(db, {
    entidad: 'categoria',
    entidadId: categoriaId,
    tipo: 'update',
    payload: categoriaAFila({ ...aCategoria(fila), nombre }),
  });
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

  const gastos = await listarGastosPorCategoria(db, categoriaId);
  const ahora = new Date().toISOString();

  await enTransaccion(db, async () => {
    await db.runAsync(
      `UPDATE gastos
       SET categoria_id = 'otros',
           etiqueta = COALESCE(etiqueta, ?),
           actualizado_en = ?,
           version = version + 1
       WHERE categoria_id = ?`,
      [fila.nombre, ahora, categoriaId],
    );

    for (const gasto of gastos) {
      const actualizado: Gasto = {
        ...gasto,
        categoriaId: 'otros',
        etiqueta: gasto.etiqueta ?? fila.nombre,
        actualizadoEn: ahora,
        version: gasto.version + 1,
      };

      await encolar(db, {
        entidad: 'gasto',
        entidadId: gasto.id,
        tipo: 'update',
        payload: gastoAFila(actualizado),
      });
    }

    await db.runAsync('DELETE FROM categorias WHERE id = ?', [categoriaId]);

    await encolar(db, {
      entidad: 'categoria',
      entidadId: categoriaId,
      tipo: 'delete',
      payload: {},
    });
  });
}
