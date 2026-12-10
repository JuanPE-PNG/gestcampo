import { interpretarRespuestaRestauracion } from './restauracion';

const respuesta = {
  restaurado: {
    id: 'b1',
    nivel: 'diario',
    creado_en: '2026-12-09T05:00:00.000Z',
    hash: 'abc',
  },
  previo: { id: 'b2' },
  categorias: 5,
  mensajes: 10,
  gastos: 12,
  historial: 3,
};

describe('interpretarRespuestaRestauracion', () => {
  it('lee la respuesta del servidor', () => {
    expect(interpretarRespuestaRestauracion(respuesta)).toEqual({
      backupId: 'b1',
      nivel: 'diario',
      creadoEn: '2026-12-09T05:00:00.000Z',
      hash: 'abc',
      previoId: 'b2',
      categorias: 5,
      mensajes: 10,
      gastos: 12,
      historial: 3,
    });
  });

  it('exige la copia previa del estado actual', () => {
    expect(() =>
      interpretarRespuestaRestauracion({ ...respuesta, previo: null }),
    ).toThrow();
  });

  it('rechaza un nivel desconocido', () => {
    expect(() =>
      interpretarRespuestaRestauracion({
        ...respuesta,
        restaurado: { ...respuesta.restaurado, nivel: 'anual' },
      }),
    ).toThrow();
  });

  it('rechaza conteos inválidos', () => {
    expect(() =>
      interpretarRespuestaRestauracion({ ...respuesta, gastos: 'muchos' }),
    ).toThrow();
  });
});
