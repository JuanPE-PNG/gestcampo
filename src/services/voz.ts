import * as Crypto from 'expo-crypto';

import { listarCategorias } from '@/data/categorias-repositorio';
import { getDb } from '@/data/db-expo';
import { insertarGastos } from '@/data/gastos-repositorio';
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

/**
 * Transcribe una nota ya guardada, la interpreta y crea sus gastos.
 *
 * El audio y el texto del mensaje no se tocan: la transcripción se guarda
 * aparte, como interpretación. Si falla, el mensaje queda `con_error` y no se
 * pierde la nota.
 */
export async function procesarNotaDeVoz(
  mensaje: Mensaje,
): Promise<ResultadoVoz> {
  if (mensaje.tipo !== 'audio' || !mensaje.audioUri) {
    throw new Error('El mensaje no es una nota de voz.');
  }

  const db = await getDb();

  try {
    const texto = await transcribirNota(mensaje.audioUri);
    await guardarTranscripcion(db, mensaje.id, texto);

    const categorias = await listarCategorias(db);
    const resultado = parsearMensaje(texto, { categorias });
    const gastos = gastosDesdeParseo(
      { ...mensaje, transcripcion: texto },
      resultado,
      {
        id: () => Crypto.randomUUID(),
        ahora: () => new Date().toISOString(),
      },
    );

    await insertarGastos(db, gastos);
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
    await marcarEstadoParseo(db, mensaje.id, 'con_error');
    throw error;
  }
}
