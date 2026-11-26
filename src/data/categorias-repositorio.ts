import type { Categoria } from '@/domain/types';

import type { BaseDatos } from './tipos';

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
