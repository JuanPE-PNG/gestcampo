import * as Crypto from 'expo-crypto';

import {
  eliminarCategoria as eliminarCategoriaDb,
  insertarCategoria,
  renombrarCategoria as renombrarCategoriaDb,
  siguienteOrden,
} from '@/data/categorias-repositorio';
import { getDb } from '@/data/db-expo';
import type { Categoria } from '@/domain/types';

export async function crearCategoria(nombre: string): Promise<Categoria> {
  const limpio = nombre.trim();
  if (!limpio) throw new Error('El nombre de la categoría no puede estar vacío.');

  const db = await getDb();
  const categoria: Categoria = {
    id: Crypto.randomUUID(),
    nombre: limpio,
    orden: await siguienteOrden(db),
    esRespaldo: false,
    creadoEn: new Date().toISOString(),
  };

  await insertarCategoria(db, categoria);
  return categoria;
}

export async function renombrarCategoria(
  categoriaId: string,
  nombre: string,
): Promise<void> {
  const limpio = nombre.trim();
  if (!limpio) throw new Error('El nombre de la categoría no puede estar vacío.');

  await renombrarCategoriaDb(await getDb(), categoriaId, limpio);
}

export async function eliminarCategoria(categoriaId: string): Promise<void> {
  await eliminarCategoriaDb(await getDb(), categoriaId);
}
