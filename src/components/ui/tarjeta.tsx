import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  colors,
  elevation,
  fontSize,
  fontWeight,
  radius,
  spacing,
} from '@/theme/tokens';

type Props = {
  children: ReactNode;
  estilo?: StyleProp<ViewStyle>;
};

/** Bloque blanco con borde y sombra suave: la unidad visual de las pantallas. */
export function Tarjeta({ children, estilo }: Props) {
  return <View style={[styles.tarjeta, estilo]}>{children}</View>;
}

type FilaProps = {
  etiqueta: string;
  valor: string;
  /** La última fila de la tarjeta no lleva separador. */
  conSeparador?: boolean;
};

/** Renglón “etiqueta / valor” que se lee como una sola frase. */
export function FilaInfo({
  etiqueta,
  valor,
  conSeparador = true,
}: FilaProps) {
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${etiqueta}: ${valor}`}
      style={[styles.fila, conSeparador && styles.separador]}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <Text style={styles.valor}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    elevation: elevation.card,
    shadowColor: '#000000',
    shadowOpacity: 0.04,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  fila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 44,
    alignItems: 'center',
  },
  separador: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  etiqueta: {
    flexShrink: 1,
    color: colors.textMuted,
    fontSize: fontSize.body,
    lineHeight: 22,
  },
  valor: {
    flexShrink: 1,
    color: colors.text,
    fontSize: fontSize.body,
    lineHeight: 22,
    fontWeight: fontWeight.medium,
    textAlign: 'right',
  },
});
