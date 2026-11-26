import * as Crypto from 'expo-crypto';

import { getDb } from '@/data/db-expo';
import { listarResumenesDeDias } from '@/data/dias-repositorio';
import {
  listarGastosPorFecha,
  marcarFechaRevisada,
  marcarRevisado,
} from '@/data/gastos-repositorio';
import type { DiaResumen, Gasto } from '@/domain/types';

function generador() {
  return {
    id: () => Crypto.randomUUID(),
    ahora: () => new Date().toISOString(),
  };
}

export async function cargarDias(): Promise<DiaResumen[]> {
  return listarResumenesDeDias(await getDb());
}

export async function cargarGastosDelDia(fecha: string): Promise<Gasto[]> {
  return listarGastosPorFecha(await getDb(), fecha);
}

export async function marcarGastoRevisado(
  gastoId: string,
): Promise<Gasto | null> {
  return marcarRevisado(await getDb(), gastoId, generador());
}

export async function marcarDiaRevisado(fecha: string): Promise<number> {
  return marcarFechaRevisada(await getDb(), fecha, generador());
}
