import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  colors,
  fontSize,
  fontWeight,
  radius,
  spacing,
  touchTarget,
} from '@/theme/tokens';

type Icono = ComponentProps<typeof Ionicons>['name'];

export type VarianteBoton = 'primario' | 'secundario' | 'fantasma' | 'peligro';

type Props = {
  titulo: string;
  onPress: () => void;
  variante?: VarianteBoton;
  icono?: Icono;
  cargando?: boolean;
  deshabilitado?: boolean;
  /** Para botones que solo muestran un ícono o un texto corto. */
  etiquetaAccesible?: string;
  estilo?: StyleProp<ViewStyle>;
};

const POR_VARIANTE: Record<
  VarianteBoton,
  { fondo: string; borde: string | null; color: string }
> = {
  primario: { fondo: colors.primary, borde: null, color: colors.onPrimary },
  secundario: {
    fondo: colors.surface,
    borde: colors.borderStrong,
    color: colors.primary,
  },
  fantasma: { fondo: 'transparent', borde: null, color: colors.primary },
  peligro: { fondo: colors.danger, borde: null, color: colors.onPrimary },
};

/** Botón de la app: 48 puntos de alto, estado de carga y lectura accesible. */
export function Boton({
  titulo,
  onPress,
  variante = 'primario',
  icono,
  cargando = false,
  deshabilitado = false,
  etiquetaAccesible,
  estilo,
}: Props) {
  const inactivo = deshabilitado || cargando;
  const colores = POR_VARIANTE[variante];

  return (
    <Pressable
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityLabel={etiquetaAccesible ?? titulo}
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: colores.fondo,
          borderWidth: colores.borde ? 1 : 0,
          borderColor: colores.borde ?? undefined,
        },
        inactivo && styles.inactivo,
        pressed && styles.presionado,
        estilo,
      ]}>
      {cargando ? (
        <ActivityIndicator color={colores.color} />
      ) : (
        <>
          {icono ? (
            <Ionicons name={icono} size={18} color={colores.color} />
          ) : null}
          <Text style={[styles.texto, { color: colores.color }]}>
            {titulo}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'stretch',
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  inactivo: {
    opacity: 0.45,
  },
  presionado: {
    opacity: 0.8,
  },
  texto: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
});
