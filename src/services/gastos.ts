import * as Crypto from 'expo-crypto';

import { listarCategorias } from '@/data/categorias-repositorio';
import { getDb } from '@/data/db-expo';
import {
  actualizarGasto,
  anularGasto,
  listarGastos,
  listarHistorial,
  type CambiosGasto,
} from '@/data/gastos-repositorio';
import type { Categoria, Gasto, HistorialGasto } from '@/domain/types';

function generador() {
  return {
    id: () => Crypto.randomUUID(),
    ahora: () => new Date().toISOString(),
  };
}

export async function cargarGastos(): Promise<Gasto[]> {
  return listarGastos(await getDb());
}

export async function cargarCategorias(): Promise<Categoria[]> {
  return listarCategorias(await getDb());
}

export async function cargarHistorial(
  gastoId: string,
): Promise<HistorialGasto[]> {
  return listarHistorial(await getDb(), gastoId);
}

export async function editarGasto(
  gastoId: string,
  cambios: CambiosGasto,
  motivo: string,
): Promise<Gasto | null> {
  return actualizarGasto(await getDb(), gastoId, cambios, motivo, generador());
}

export async function anularGastoPorId(
  gastoId: string,
  motivo: string,
): Promise<Gasto | null> {
  return anularGasto(await getDb(), gastoId, motivo, generador());
}
