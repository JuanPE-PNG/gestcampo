/**
 * Grabación de voz para el chat (F7).
 *
 * Lógica pura: duración legible, validación de la grabación y nombre del
 * archivo. La grabación en sí vive en el componente, porque depende del
 * micrófono y del sistema.
 */

/** Menos de medio segundo es un toque accidental. */
export const DURACION_MINIMA_MS = 500;

/** Más de dos minutos no entra en una anotación de gastos. */
export const DURACION_MAXIMA_MS = 120_000;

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

/** "audio-2026-12-10T143000.m4a", sin caracteres problemáticos. */
export function nombreArchivoAudio(instante: string): string {
  const limpio = instante.replace(/[^0-9]/g, '').slice(0, 14);
  return `audio-${limpio || 'nota'}.m4a`;
}
