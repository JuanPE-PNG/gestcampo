/**
 * Contraste WCAG para los colores de la app.
 *
 * Sirve para dos cosas:
 * - probar que la paleta cumple (las pruebas de `tokens.test.ts` la recorren),
 * - y calcular a mano cuando se agrega un color nuevo.
 *
 * Referencia: WCAG 2.1, criterios 1.4.3 (texto) y 1.4.11 (controles).
 */

function canal(valor: number): number {
  const proporcion = valor / 255;
  return proporcion <= 0.03928
    ? proporcion / 12.92
    : ((proporcion + 0.055) / 1.055) ** 2.4;
}

/** Luminancia relativa de un color `#RRGGBB`. Lanza si el formato no sirve. */
export function luminancia(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) {
    throw new Error(`Color inválido: ${hex}`);
  }

  const rojo = canal(parseInt(hex.slice(1, 3), 16));
  const verde = canal(parseInt(hex.slice(3, 5), 16));
  const azul = canal(parseInt(hex.slice(5, 7), 16));

  return 0.2126 * rojo + 0.7152 * verde + 0.0722 * azul;
}

/** Relación de contraste entre dos colores, de 1 a 21. */
export function contraste(colorA: string, colorB: string): number {
  const a = luminancia(colorA);
  const b = luminancia(colorB);
  const [claro, oscuro] = a > b ? [a, b] : [b, a];

  return (claro + 0.05) / (oscuro + 0.05);
}

/** Texto normal exige 4.5:1; texto grande (18 pt o 14 pt negrita), 3:1. */
export function cumpleContraste(
  color: string,
  fondo: string,
  tamano: 'normal' | 'grande' = 'normal',
): boolean {
  return contraste(color, fondo) >= (tamano === 'grande' ? 3 : 4.5);
}
