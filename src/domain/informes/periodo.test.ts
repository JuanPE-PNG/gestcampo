import { calcularPeriodo } from './periodo';

describe('calcularPeriodo', () => {
  it('el diario es un solo día', () => {
    expect(calcularPeriodo('diario', '2026-11-28')).toEqual({
      tipo: 'diario',
      desde: '2026-11-28',
      hasta: '2026-11-28',
    });
  });

  it('la semana va de lunes a domingo', () => {
    expect(calcularPeriodo('semanal', '2026-11-28')).toEqual({
      tipo: 'semanal',
      desde: '2026-11-23',
      hasta: '2026-11-29',
    });
  });

  it('la semana funciona también si la referencia es domingo', () => {
    expect(calcularPeriodo('semanal', '2026-11-29')).toEqual({
      tipo: 'semanal',
      desde: '2026-11-23',
      hasta: '2026-11-29',
    });
  });

  it('el mensual cubre el mes completo', () => {
    expect(calcularPeriodo('mensual', '2026-02-15')).toEqual({
      tipo: 'mensual',
      desde: '2026-02-01',
      hasta: '2026-02-28',
    });
  });

  it('el anual cubre el año completo', () => {
    expect(calcularPeriodo('anual', '2026-06-10')).toEqual({
      tipo: 'anual',
      desde: '2026-01-01',
      hasta: '2026-12-31',
    });
  });

  it('acepta un rango personalizado', () => {
    expect(
      calcularPeriodo('personalizado', '2026-11-28', {
        desde: '2026-11-10',
        hasta: '2026-11-20',
      }),
    ).toEqual({
      tipo: 'personalizado',
      desde: '2026-11-10',
      hasta: '2026-11-20',
    });
  });

  it('rechaza un rango invertido', () => {
    expect(() =>
      calcularPeriodo('personalizado', '2026-11-28', {
        desde: '2026-11-20',
        hasta: '2026-11-10',
      }),
    ).toThrow();
  });

  it('rechaza una fecha inválida', () => {
    expect(() => calcularPeriodo('diario', '2026-02-31')).toThrow();
  });
});
