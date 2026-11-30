import { interpretarEstadoDispositivo } from './estado';

describe('interpretarEstadoDispositivo', () => {
  it('reconoce el dispositivo activo', () => {
    expect(interpretarEstadoDispositivo({ estado: 'activo' })).toEqual({
      estado: 'activo',
      nombreOtro: null,
    });
  });

  it('reconoce que hay otro dispositivo activo', () => {
    expect(
      interpretarEstadoDispositivo({
        estado: 'otro_dispositivo',
        nombre: 'Pixel 8 (Android)',
      }),
    ).toEqual({
      estado: 'otro',
      nombreOtro: 'Pixel 8 (Android)',
    });
  });

  it('tolera que el otro dispositivo no tenga nombre', () => {
    expect(
      interpretarEstadoDispositivo({ estado: 'otro_dispositivo' }),
    ).toEqual({
      estado: 'otro',
      nombreOtro: null,
    });
  });

  it('rechaza una respuesta desconocida', () => {
    expect(() => interpretarEstadoDispositivo(null)).toThrow();
    expect(() => interpretarEstadoDispositivo({ estado: 'raro' })).toThrow();
  });
});
