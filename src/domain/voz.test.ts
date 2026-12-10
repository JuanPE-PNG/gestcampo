import {
  DURACION_MAXIMA_MS,
  DURACION_MINIMA_MS,
  MODELO_VOZ,
  formatearDuracion,
  limpiarTranscripcion,
  notaSinTranscribir,
  textoDeTranscripcion,
  transcripcionUtil,
  validarGrabacion,
} from './voz';
import type { Mensaje } from './types';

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

describe('MODELO_VOZ', () => {
  it('apunta a un modelo multilingüe de Whisper', () => {
    expect(MODELO_VOZ.archivo).toBe('ggml-base-q5_1.bin');
    expect(MODELO_VOZ.url.endsWith(MODELO_VOZ.archivo)).toBe(true);
    expect(MODELO_VOZ.idioma).toBe('es');
    expect(MODELO_VOZ.bytes).toBeGreaterThan(MODELO_VOZ.bytesMinimos);
  });
});

describe('limpiarTranscripcion', () => {
  it('quita etiquetas de ruido y espacios de más', () => {
    expect(limpiarTranscripcion('  Compré   aceite [BLANK_AUDIO] ')).toBe(
      'Compré aceite',
    );
    expect(limpiarTranscripcion('(música) dos bultos de urea')).toBe(
      'dos bultos de urea',
    );
    expect(limpiarTranscripcion('*ruido* filtro 30 mil')).toBe('filtro 30 mil');
  });
});

describe('transcripcionUtil', () => {
  it('acepta una nota con contenido', () => {
    expect(transcripcionUtil('compré 12 galones de leche a 500 mil')).toBe(true);
  });

  it('rechaza vacío y ruido', () => {
    expect(transcripcionUtil('')).toBe(false);
    expect(transcripcionUtil('...')).toBe(false);
    expect(transcripcionUtil('[BLANK_AUDIO]')).toBe(false);
  });

  it('rechaza las frases típicas de alucinación', () => {
    expect(transcripcionUtil('Gracias por ver el video')).toBe(false);
    expect(transcripcionUtil('Suscríbete al canal')).toBe(false);
  });
});

describe('notaSinTranscribir', () => {
  const base: Mensaje = {
    id: 'm1',
    deviceId: 'd1',
    creadoEn: '2026-12-10T12:00:00.000Z',
    tipo: 'audio',
    texto: '',
    audioUri: 'file:///nota.wav',
    transcripcion: null,
    estadoParseo: 'pendiente',
  };

  it('reconoce una nota pendiente', () => {
    expect(notaSinTranscribir(base)).toBe(true);
  });

  it('no marca una nota ya transcrita', () => {
    expect(notaSinTranscribir({ ...base, transcripcion: 'aceite' })).toBe(false);
  });

  it('no marca un mensaje de texto', () => {
    expect(notaSinTranscribir({ ...base, tipo: 'texto' })).toBe(false);
  });
});

describe('textoDeTranscripcion', () => {  it('devuelve el texto limpio', () => {
    expect(
      textoDeTranscripcion({ result: '  aceite 45 mil ', isAborted: false }),
    ).toBe('aceite 45 mil');
  });

  it('falla si se canceló', () => {
    expect(() =>
      textoDeTranscripcion({ result: 'algo', isAborted: true }),
    ).toThrow();
  });

  it('falla si no se entendió nada', () => {
    expect(() =>
      textoDeTranscripcion({ result: '  ', isAborted: false }),
    ).toThrow();
  });
});
