import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatearMonto } from '@/domain/money';
import type { Gasto } from '@/domain/types';
import { colors, radius, spacing } from '@/theme/tokens';

type Props = {
  gasto: Gasto;
  categoriaNombre: string;
  onPress: () => void;
  onRevisar: () => void;
};

function horaLocal(iso: string): string {
  const fecha = new Date(iso);
  return `${String(fecha.getHours()).padStart(2, '0')}:${String(
    fecha.getMinutes(),
  ).padStart(2, '0')}`;
}

export function GastoDia({
  gasto,
  categoriaNombre,
  onPress,
  onRevisar,
}: Props) {
  const anulado = gasto.estadoCiclo === 'anulado';
  const revisado = gasto.estadoCiclo === 'revisado';
  const etiqueta =
    gasto.categoriaId === 'otros' && gasto.etiqueta
      ? ` · ${gasto.etiqueta}`
      : '';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Editar gasto ${gasto.concepto}`}
      style={[styles.tarjeta, anulado && styles.tarjetaAnulada]}>
      <View style={styles.izquierda}>
        <Text
          style={[styles.concepto, anulado && styles.tachado]}
          numberOfLines={1}>
          {gasto.concepto || 'Sin concepto'}
        </Text>
        <Text style={styles.detalle} numberOfLines={1}>
          {categoriaNombre}
          {etiqueta} · {horaLocal(gasto.creadoEn)}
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

        {anulado ? (
          <Text style={styles.estadoAnulado}>Anulado</Text>
        ) : revisado ? (
          <View style={styles.estadoFila}>
            <Ionicons
              name="checkmark-circle"
              size={16}
              color={colors.success}
            />
            <Text style={styles.estadoRevisado}>Revisado</Text>
          </View>
        ) : (
          <Pressable
            onPress={(evento) => {
              evento.stopPropagation();
              onRevisar();
            }}
            accessibilityRole="button"
            accessibilityLabel="Marcar como revisado"
            style={styles.botonRevisar}>
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color={colors.primary}
            />
            <Text style={styles.textoRevisar}>Revisar</Text>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  tarjetaAnulada: {
    opacity: 0.55,
  },
  izquierda: {
    flex: 1,
    gap: 2,
  },
  concepto: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  detalle: {
    color: colors.textMuted,
    fontSize: 12,
  },
  derecha: {
    alignItems: 'flex-end',
    gap: 4,
  },
  monto: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  sinMonto: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: '700',
  },
  estadoAnulado: {
    color: colors.danger,
    fontSize: 11,
    fontWeight: '700',
  },
  estadoFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  estadoRevisado: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '700',
  },
  botonRevisar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  textoRevisar: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  tachado: {
    textDecorationLine: 'line-through',
  },
});
