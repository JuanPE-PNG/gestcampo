/**
 * Grabación y transcripción de voz (F7).
 *
 * Lógica pura: duración legible, validación de la grabación, modelo de
 * Whisper y limpieza de la transcripción. La grabación y la inferencia viven
 * en componentes y servicios, porque dependen del micrófono y del sistema.
 */

import type { Mensaje } from './types';

/** Menos de medio segundo es un toque accidental. */
export const DURACION_MINIMA_MS = 500;

/** Más de dos minutos no entra en una anotación de gastos. */
export const DURACION_MAXIMA_MS = 120_000;

/**
 * Modelo de Whisper: multilingüe, cuantizado a 5 bits (57 MB). Se descarga
 * una vez en casa y después la transcripción funciona sin internet.
 */
export const MODELO_VOZ = {
  archivo: 'ggml-base-q5_1.bin',
  url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin',
  bytes: 59_707_625,
  /** Debajo de esto se considera una descarga incompleta. */
  bytesMinimos: 55_000_000,
  idioma: 'es',
  etiqueta: 'Base multilingüe (57 MB)',
} as const;

/** "0:07", "1:23". */
export function formatearDuracion(milisegundos: number): string {
  if (!Number.isFinite(milisegundos) || milisegundos < 0) return '0:00';

  const total = Math.round(milisegundos / 1000);
  const minutos = Math.floor(total / 60);
  const segundos = total % 60;
  return `${minutos}:${String(segundos).padStart(2, '0')}`;
}

export type ValidacionGrabacion =
  | { valida: true }
  | { valida: false; motivo: 'muy-corta' | 'muy-larga' };

export function validarGrabacion(milisegundos: number): ValidacionGrabacion {
  if (!Number.isFinite(milisegundos) || milisegundos < DURACION_MINIMA_MS) {
    return { valida: false, motivo: 'muy-corta' };
  }

  if (milisegundos > DURACION_MAXIMA_MS) {
    return { valida: false, motivo: 'muy-larga' };
  }

  return { valida: true };
}

/** Quita etiquetas que Whisper inventa sobre música, ruido o silencio. */
export function limpiarTranscripcion(texto: string): string {
  return texto
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\*[^*]*\*/g, ' ')
    .replace(/\((?:m[uú]sica|aplausos|risas|silencio|ruido)[^)]*\)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ALUCINACIONES = [
  'gracias por ver el video',
  'gracias por ver',
  'suscribete al canal',
  'subtitulos realizados por',
  'subtitulos por la comunidad',
  'www.',
  'amara.org',
  'hasta la proxima',
];

function sinTildes(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** ¿La transcripción dice algo aprovechable o es ruido? */
export function transcripcionUtil(texto: string): boolean {
  const limpio = sinTildes(limpiarTranscripcion(texto));
  const contenido = limpio.replace(/[^a-z0-9]/g, '');

  if (contenido.length < 3) return false;

  return !ALUCINACIONES.some(
    (frase) => limpio === frase || limpio.startsWith(`${frase} `),
  );
}

/** ¿La nota todavía no tiene transcripción? */
export function notaSinTranscribir(mensaje: Mensaje): boolean {
  return mensaje.tipo === 'audio' && Boolean(mensaje.audioUri) && !mensaje.transcripcion;
}

/** Texto final a partir del resultado de Whisper. */
export function textoDeTranscripcion(resultado: {
  result: string;
  isAborted: boolean;
}): string {
  if (resultado.isAborted) {
    throw new Error('La transcripción se canceló.');
  }

  const texto = limpiarTranscripcion(resultado.result);

  if (!transcripcionUtil(texto)) {
    throw new Error('No se entendió la nota de voz.');
  }

  return texto;
}
