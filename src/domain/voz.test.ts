import {
  DURACION_MAXIMA_MS,
  DURACION_MINIMA_MS,
  formatearDuracion,
  nombreArchivoAudio,
  validarGrabacion,
} from './voz';

describe('formatearDuracion', () => {
  it('muestra minutos y segundos', () => {
    expect(formatearDuracion(0)).toBe('0:00');
    expect(formatearDuracion(7_000)).toBe('0:07');
    expect(formatearDuracion(65_000)).toBe('1:05');
    expect(formatearDuracion(120_000)).toBe('2:00');
  });

  it('tolera valores raros', () => {
    expect(formatearDuracion(-5)).toBe('0:00');
    expect(formatearDuracion(Number.NaN)).toBe('0:00');
  });
});

describe('validarGrabacion', () => {
  it('acepta una grabación normal', () => {
    expect(validarGrabacion(3_000)).toEqual({ valida: true });
  });

  it('rechaza un toque accidental', () => {
    expect(validarGrabacion(DURACION_MINIMA_MS - 1)).toEqual({
      valida: false,
      motivo: 'muy-corta',
    });
  });

  it('rechaza una grabación demasiado larga', () => {
    expect(validarGrabacion(DURACION_MAXIMA_MS + 1)).toEqual({
      valida: false,
      motivo: 'muy-larga',
    });
  });

  it('acepta justo en los límites', () => {
    expect(validarGrabacion(DURACION_MINIMA_MS)).toEqual({ valida: true });
    expect(validarGrabacion(DURACION_MAXIMA_MS)).toEqual({ valida: true });
  });
});

describe('nombreArchivoAudio', () => {
  it('usa el instante sin símbolos', () => {
    expect(nombreArchivoAudio('2026-12-10T14:30:00.000Z')).toBe(
      'audio-20261210143000.m4a',
    );
  });

  it('tiene un respaldo si el instante no sirve', () => {
    expect(nombreArchivoAudio('')).toBe('audio-nota.m4a');
  });
});
