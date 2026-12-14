import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatearMonto, precioUnitarioMenor } from '@/domain/money';
import type { Gasto } from '@/domain/types';
import { colors, spacing } from '@/theme/tokens';

type Props = {
  gasto: Gasto;
  categoriaNombre: string;
  conSeparador?: boolean;
  onPress: () => void;
};

export function GastoResumen({
  gasto,
  categoriaNombre,
  conSeparador = false,
  onPress,
}: Props) {
  const anulado = gasto.estadoCiclo === 'anulado';
  const etiqueta =
    gasto.categoriaId === 'otros' && gasto.etiqueta
      ? ` · ${gasto.etiqueta}`
      : '';
  const unitario = precioUnitarioMenor(gasto.montoMenor, gasto.cantidad);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Editar gasto ${gasto.concepto}`}
      style={[styles.fila, conSeparador && styles.separador]}>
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
        {unitario !== null ? (
          <Text style={styles.unitario}>
            {gasto.cantidad} {gasto.unidad ?? 'u.'} ×{' '}
            {formatearMonto(unitario)}
          </Text>
        ) : null}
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
    paddingVertical: spacing.sm,
  },
  separador: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  izquierda: {
    flex: 1,
    gap: 1,
  },
  concepto: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  categoria: {
    color: colors.textMuted,
    fontSize: 11,
  },
  derecha: {
    alignItems: 'flex-end',
    gap: 1,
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
    fontSize: 10,
    fontWeight: '700',
  },
  unitario: {
    color: colors.textMuted,
    fontSize: 10,
  },
  tachado: {
    textDecorationLine: 'line-through',
  },
});
