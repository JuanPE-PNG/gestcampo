import * as Crypto from 'expo-crypto';

import { listarCategorias } from '@/data/categorias-repositorio';
import { getDb } from '@/data/db-expo';
import {
  insertarGastos,
  listarGastosPorMensaje,
} from '@/data/gastos-repositorio';
import {
  guardarTranscripcion,
  marcarEstadoParseo,
} from '@/data/mensajes-repositorio';
import { gastosDesdeParseo } from '@/domain/gastos/desde-mensaje';
import { parsearMensaje } from '@/domain/parser/parser';
import type { Gasto, Mensaje } from '@/domain/types';
import { transcribirNota } from '@/voz/transcribir';

export type ResultadoVoz = {
  mensaje: Mensaje;
  gastos: Gasto[];
};

/** Evita dos transcripciones simultáneas de la misma nota. */
const enProceso = new Set<string>();

export function estaProcesandoVoz(mensajeId: string): boolean {
  return enProceso.has(mensajeId);
}

/**
 * Transcribe una nota ya guardada, la interpreta y crea sus gastos.
 *
 * El audio y el texto del mensaje no se tocan: la transcripción se guarda
 * aparte, como interpretación. Si falla, el mensaje queda `con_error` y no se
 * pierde la nota. Se puede reintentar: si los gastos ya existen, no se
 * duplican.
 */
export async function procesarNotaDeVoz(
  mensaje: Mensaje,
): Promise<ResultadoVoz> {
  if (mensaje.tipo !== 'audio' || !mensaje.audioUri) {
    throw new Error('El mensaje no es una nota de voz.');
  }

  if (enProceso.has(mensaje.id)) {
    throw new Error('La nota ya se está transcribiendo.');
  }

  enProceso.add(mensaje.id);

  try {
    const db = await getDb();
    const texto = await transcribirNota(mensaje.audioUri);
    await guardarTranscripcion(db, mensaje.id, texto);

    const existentes = await listarGastosPorMensaje(db, mensaje.id);
    let gastos = existentes;

    if (existentes.length === 0) {
      const categorias = await listarCategorias(db);
      const resultado = parsearMensaje(texto, { categorias });
      gastos = gastosDesdeParseo({ ...mensaje, transcripcion: texto }, resultado, {
        id: () => Crypto.randomUUID(),
        ahora: () => new Date().toISOString(),
      });

      await insertarGastos(db, gastos);
    }

    await marcarEstadoParseo(db, mensaje.id, 'interpretado');

    return {
      mensaje: {
        ...mensaje,
        transcripcion: texto,
        estadoParseo: 'interpretado',
      },
      gastos,
    };
  } catch (error) {
    const db = await getDb();
    await marcarEstadoParseo(db, mensaje.id, 'con_error');
    throw error;
  } finally {
    enProceso.delete(mensaje.id);
  }
}
