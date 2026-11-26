import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatearMonto } from '@/domain/money';
import type { Gasto } from '@/domain/types';
import { colors, radius, spacing } from '@/theme/tokens';

type Props = {
  gasto: Gasto;
  categoriaNombre: string;
  onPress: () => void;
};

export function GastoResumen({ gasto, categoriaNombre, onPress }: Props) {
  const anulado = gasto.estadoCiclo === 'anulado';
  const etiqueta =
    gasto.categoriaId === 'otros' && gasto.etiqueta
      ? ` · ${gasto.etiqueta}`
      : '';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Editar gasto ${gasto.concepto}`}
      style={[styles.fila, anulado && styles.filaAnulada]}>
      <View style={styles.izquierda}>
        <Text
          style={[styles.concepto, anulado && styles.tachado]}
          numberOfLines={1}>
          {gasto.concepto || 'Sin concepto'}
        </Text>
        <Text style={styles.categoria} numberOfLines={1}>
          {categoriaNombre}
          {etiqueta}
        </Text>
      </View>

      <View style={styles.derecha}>
        {gasto.montoMenor === null ? (
          <Text style={styles.sinMonto}>Sin monto</Text>
        ) : (
          <Text style={[styles.monto, anulado && styles.tachado]}>
            {formatearMonto(gasto.montoMenor)}
          </Text>
        )}
        {anulado ? <Text style={styles.anulado}>Anulado</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    maxWidth: '85%',
    alignSelf: 'flex-end',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  filaAnulada: {
    opacity: 0.55,
  },
  izquierda: {
    flex: 1,
    gap: 2,
  },
  concepto: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  categoria: {
    color: colors.textMuted,
    fontSize: 12,
  },
  derecha: {
    alignItems: 'flex-end',
    gap: 2,
  },
  monto: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  sinMonto: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: '700',
  },
  anulado: {
    color: colors.danger,
    fontSize: 11,
    fontWeight: '700',
  },
  tachado: {
    textDecorationLine: 'line-through',
  },
});
