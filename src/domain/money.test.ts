import {
  formatearMonto,
  parsearMonto,
  precioUnitarioMenor,
} from './money';

describe('parsearMonto', () => {
  it.each([
    ['45000', 4_500_000],
    ['45.000', 4_500_000],
    ['45.000,50', 4_500_050],
    ['1.234,56', 123_456],
    ['1,234.56', 123_456],
    ['$ 87.500', 8_750_000],
    ['0,75', 75],
    ['1.234.567', 123_456_700],
    ['-2.500', -250_000],
  ])('interpreta %s como %i unidades menores', (entrada, esperado) => {
    expect(parsearMonto(entrada)).toBe(esperado);
  });

  it.each(['', '   ', 'abc', '1.2345', '12.'])('rechaza %p', (entrada) => {
    expect(parsearMonto(entrada)).toBeNull();
  });
});

describe('formatearMonto', () => {
  it('muestra el monto con separador de miles', () => {
    expect(formatearMonto(4_500_000)).toContain('45.000');
  });

  it('conserva los centavos cuando existen', () => {
    expect(formatearMonto(4_500_050)).toContain('45.000,50');
  });
});

describe('precioUnitarioMenor', () => {
  it('divide el total entre la cantidad', () => {
    // 12 tuercas por 12.000 pesos: cada una a 1.000.
    expect(precioUnitarioMenor(1_200_000, 12)).toBe(100_000);
  });

  it('redondea al centavo cuando no es exacto', () => {
    // 500.000 pesos entre 12: 41.666,666...
    expect(precioUnitarioMenor(50_000_000, 12)).toBe(4_166_667);
  });

  it('no calcula unitario sin monto o con cantidad 1', () => {
    expect(precioUnitarioMenor(null, 12)).toBeNull();
    expect(precioUnitarioMenor(1_200_000, null)).toBeNull();
    expect(precioUnitarioMenor(1_200_000, 1)).toBeNull();
    expect(precioUnitarioMenor(1_200_000, 0)).toBeNull();
  });
});
