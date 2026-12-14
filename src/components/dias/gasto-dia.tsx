import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatearMonto, precioUnitarioMenor } from '@/domain/money';
import type { Gasto } from '@/domain/types';
import {
  colors,
  fontWeight,
  radius,
  spacing,
  touchTarget,
} from '@/theme/tokens';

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

function etiquetaAccesible(gasto: Gasto, categoriaNombre: string): string {
  const monto =
    gasto.montoMenor === null ? 'sin monto' : formatearMonto(gasto.montoMenor);
  const estado =
    gasto.estadoCiclo === 'anulado'
      ? 'anulado'
      : gasto.estadoCiclo === 'revisado'
        ? 'revisado'
        : 'sin revisar';
  const unitario = precioUnitarioMenor(gasto.montoMenor, gasto.cantidad);
  const detalleUnidad =
    unitario === null
      ? ''
      : `, ${gasto.cantidad} ${gasto.unidad ?? 'unidades'} a ${formatearMonto(unitario)}`;

  return `${gasto.concepto || 'Sin concepto'}, ${monto}${detalleUnidad}, ${categoriaNombre}, ${estado}`;
}

export function GastoDia({
  gasto,
  categoriaNombre,
  onPress,
  onRevisar,
}: Props) {
  const anulado = gasto.estadoCiclo === 'anulado';
  const revisado = gasto.estadoCiclo === 'revisado';
  const unitario = precioUnitarioMenor(gasto.montoMenor, gasto.cantidad);
  const etiqueta =
    gasto.categoriaId === 'otros' && gasto.etiqueta
      ? ` · ${gasto.etiqueta}`
      : '';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiquetaAccesible(gasto, categoriaNombre)}
      accessibilityHint="Abre el editor del gasto"
      style={({ pressed }) => [
        styles.tarjeta,
        anulado && styles.tarjetaAnulada,
        pressed && styles.presionado,
      ]}>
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

        {unitario !== null ? (
          <Text style={styles.unitario}>
            {gasto.cantidad} {gasto.unidad ?? 'u.'} ×{' '}
            {formatearMonto(unitario)}
          </Text>
        ) : null}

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
            accessibilityLabel={`Marcar ${gasto.concepto || 'el gasto'} como revisado`}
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
    backgroundColor: colors.dangerSurface,
    borderColor: '#F3C4C4',
  },
  presionado: {
    opacity: 0.8,
  },
  izquierda: {
    flex: 1,
    gap: 2,
  },
  concepto: {
    color: colors.text,
    fontSize: 15,
    fontWeight: fontWeight.medium,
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
    fontWeight: fontWeight.bold,
  },
  sinMonto: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: fontWeight.bold,
  },
  unitario: {
    color: colors.textMuted,
    fontSize: 10,
  },
  estadoAnulado: {
    color: colors.danger,
    fontSize: 11,
    fontWeight: fontWeight.bold,
  },
  estadoFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  estadoRevisado: {
    color: colors.success,
    fontSize: 11,
    fontWeight: fontWeight.bold,
  },
  botonRevisar: {
    minHeight: touchTarget,
    minWidth: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  textoRevisar: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: fontWeight.bold,
  },
  tachado: {
    textDecorationLine: 'line-through',
  },
});
