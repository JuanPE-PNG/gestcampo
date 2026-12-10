/**
 * Tokens visuales definitivos (F8).
 *
 * Criterio: uso en exterior, con luz de día y una sola mano.
 * - Alto contraste, verificado con `contraste.ts` y sus pruebas.
 * - Tipografía grande, con alturas de línea explícitas.
 * - Áreas táctiles de 48 puntos o más.
 *
 * La app es de tema claro únicamente. El modo oscuro no es un requisito.
 */

export const colors = {
  background: '#F5F6F2',
  surface: '#FFFFFF',
  text: '#14181C',
  textMuted: '#5B6670',
  /** Separadores decorativos. No usar como único borde de un control. */
  border: '#DCE1E4',
  /** Bordes de controles: cumple 3:1 sobre blanco y sobre el fondo. */
  borderStrong: '#828C94',
  primary: '#14532D',
  onPrimary: '#FFFFFF',
  primarySoft: '#DCEFE3',
  success: '#166534',
  successSurface: '#E7F5EC',
  warning: '#B45309',
  warningSurface: '#FEF3C7',
  danger: '#B91C1C',
  dangerSurface: '#FDE8E8',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  pill: 999,
} as const;

export const fontSize = {
  caption: 12,
  body: 16,
  subtitle: 18,
  title: 24,
  display: 30,
} as const;

/** Alturas de línea: 1.25 para títulos y 1.375 para texto corrido. */
export const lineHeight = {
  caption: 16,
  body: 22,
  subtitle: 24,
  title: 30,
  display: 36,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '600',
  bold: '700',
  black: '800',
} as const;

/** Altura mínima de un control táctil. */
export const touchTarget = 48;

/** Sombra suave para tarjetas y hojas flotantes (Android). */
export const elevation = {
  card: 1,
  floating: 4,
} as const;
