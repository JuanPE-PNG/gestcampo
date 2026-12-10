import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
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

type Props = TextInputProps & {
  /** Visible y usada como etiqueta accesible del campo. */
  etiqueta?: string;
  error?: string;
  estilo?: StyleProp<ViewStyle>;
};

/** Campo de texto con etiqueta y borde de control accesible (3:1). */
export function Campo({ etiqueta, error, estilo, ...resto }: Props) {
  return (
    <View style={[styles.contenedor, estilo]}>
      {etiqueta ? <Text style={styles.etiqueta}>{etiqueta}</Text> : null}

      <TextInput
        {...resto}
        accessibilityLabel={resto.accessibilityLabel ?? etiqueta}
        accessibilityHint={error}
        placeholderTextColor={colors.textMuted}
        style={[styles.entrada, error ? styles.conError : null, resto.style]}
      />

      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    gap: spacing.xs,
  },
  etiqueta: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
    fontWeight: fontWeight.bold,
    textTransform: 'uppercase',
  },
  entrada: {
    minHeight: touchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontSize: fontSize.body,
  },
  conError: {
    borderColor: colors.danger,
  },
  error: {
    color: colors.danger,
    fontSize: fontSize.caption,
  },
});
