import type { WhisperContext } from 'whisper.rn';

import { MODELO_VOZ, textoDeTranscripcion } from '@/domain/voz';

import { ES_EXPO_GO, MOTIVO_SIN_TRANSCRIPCION } from './entorno';
import { estadoModelo, rutaDelModelo } from './modelo';

/**
 * Transcripción local con Whisper.
 *
 * `whisper.rn` es un módulo nativo: en Expo Go no existe. Por eso se importa
 * recién cuando hace falta y el error se explica desde el llamador. El
 * contexto se reutiliza entre notas para no pagar la carga del modelo cada vez.
 */
let contexto: Promise<WhisperContext> | null = null;

function mensajeDe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function obtenerContexto(): Promise<WhisperContext> {
  if (ES_EXPO_GO) {
    throw new Error(MOTIVO_SIN_TRANSCRIPCION);
  }

  const estado = await estadoModelo();

  if (!estado.descargado) {
    throw new Error('Falta descargar el modelo de voz en Ajustes.');
  }

  contexto ??= (async () => {
    const { initWhisper } = await import('whisper.rn');

    try {
      return await initWhisper({
        filePath: rutaDelModelo(),
        // CPU: el GPU de los teléfonos baratos no siempre soporta las librerías.
        useGpu: false,
      });
    } catch (error) {
      throw new Error(
        `No se pudo cargar el modelo de voz: ${mensajeDe(error)}`,
      );
    }
  })();

  try {
    return await contexto;
  } catch (error) {
    contexto = null;
    throw error;
  }
}

/** Transcribe una nota de voz (WAV 16 kHz mono). */
export async function transcribirNota(uri: string): Promise<string> {
  const ctx = await obtenerContexto();

  const { promise } = ctx.transcribe(uri, {
    language: MODELO_VOZ.idioma,
    maxThreads: 2,
    translate: false,
  });

  try {
    const resultado = await promise;
    return textoDeTranscripcion(resultado);
  } catch (error) {
    const mensaje = mensajeDe(error);

    // Estos dos ya son mensajes para la persona, no los tape el genérico.
    if (
      mensaje.startsWith('No se entendió') ||
      mensaje.startsWith('La transcripción se canceló')
    ) {
      throw error;
    }

    throw new Error(`No se pudo transcribir el audio: ${mensaje}`);
  }
}

/** Libera el modelo cuando la app ya no lo necesita. */
export async function liberarTranscripcion(): Promise<void> {
  if (!contexto) return;

  const actual = contexto;
  contexto = null;

  try {
    const ctx = await actual;
    await ctx.release();
  } catch {
    // Si no llegó a inicializarse, no hay nada que liberar.
  }
}
