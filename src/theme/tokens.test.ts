import { contraste, cumpleContraste, luminancia } from './contraste';
import { colors, touchTarget } from './tokens';

describe('luminancia', () => {
  it('da 0 para negro y 1 para blanco', () => {
    expect(luminancia('#000000')).toBe(0);
    expect(luminancia('#FFFFFF')).toBeCloseTo(1, 5);
  });

  it('rechaza formatos inválidos', () => {
    expect(() => luminancia('blanco')).toThrow();
    expect(() => luminancia('#FFF')).toThrow();
  });
});

describe('contraste', () => {
  it('da 21 entre blanco y negro', () => {
    expect(contraste('#FFFFFF', '#000000')).toBeCloseTo(21, 2);
  });

  it('es simétrico y no depende del orden', () => {
    expect(contraste('#14181C', '#F5F6F2')).toBeCloseTo(
      contraste('#F5F6F2', '#14181C'),
      5,
    );
  });
});

describe('paleta de la app', () => {
  const textos: [string, string, string][] = [
    ['texto principal', colors.text, colors.background],
    ['texto principal sobre tarjeta', colors.text, colors.surface],
    ['texto secundario', colors.textMuted, colors.background],
    ['texto secundario sobre tarjeta', colors.textMuted, colors.surface],
    ['texto sobre el verde', colors.onPrimary, colors.primary],
    ['error', colors.danger, colors.dangerSurface],
    ['aviso', colors.warning, colors.warningSurface],
    ['éxito', colors.success, colors.successSurface],
    ['acción principal', colors.primary, colors.primarySoft],
  ];

  it.each(textos)('%s cumple 4.5:1', (_nombre, color, fondo) => {
    expect(cumpleContraste(color, fondo)).toBe(true);
  });

  it('los bordes de control cumplen 3:1', () => {
    expect(contraste(colors.borderStrong, colors.surface)).toBeGreaterThanOrEqual(3);
    expect(
      contraste(colors.borderStrong, colors.background),
    ).toBeGreaterThanOrEqual(3);
  });

  it('los separadores decorativos no se usan como borde de control', () => {
    // El borde suave es solo decorativo: por eso existe `borderStrong`.
    expect(contraste(colors.border, colors.surface)).toBeLessThan(3);
  });

  it('el objetivo táctil mínimo es de 48 puntos', () => {
    expect(touchTarget).toBeGreaterThanOrEqual(48);
  });
});
