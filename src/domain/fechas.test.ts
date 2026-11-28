import {
  fechaLocalDeInstante,
  fechaLocalHoy,
  formatearDia,
  formatearFechaLarga,
} from './fechas';

describe('formatearDia', () => {
  it('muestra “Hoy” para la fecha actual', () => {
    expect(formatearDia(fechaLocalHoy())).toBe('Hoy');
  });

  it('muestra una fecha corta para fechas anteriores', () => {
    expect(formatearDia('2020-01-15')).toBe('15 ene 2020');
  });

  it('devuelve el texto original si la fecha no es válida', () => {
    expect(formatearDia('no-es-fecha')).toBe('no-es-fecha');
  });
});

describe('formatearFechaLarga', () => {
  it('arma la fecha larga en español', () => {
    expect(formatearFechaLarga('2026-11-25')).toBe(
      '25 de noviembre de 2026',
    );
  });
});

describe('fechaLocalDeInstante', () => {
  it('devuelve el día local de un instante', () => {
    expect(fechaLocalDeInstante('2026-01-15T12:00:00.000Z')).toBe(
      '2026-01-15',
    );
  });
});
