import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import type { Gasto } from '@/domain/types';
import { colors, radius, spacing } from '@/theme/tokens';

import { GastoResumen } from './gasto-resumen';

type Props = {
  gastos: Gasto[];
  nombreCategoria: (categoriaId: string | null) => string;
  onEditarGasto: (gasto: Gasto) => void;
};

export function RespuestaGastos({
  gastos,
  nombreCategoria,
  onEditarGasto,
}: Props) {
  return (
    <View style={styles.fila}>
      <View style={styles.avatar}>
        <Ionicons name="sparkles" size={14} color={colors.onPrimary} />
      </View>

      <View style={styles.burbuja}>
        <Text style={styles.encabezado}>
          GestCampo entendió{' '}
          {gastos.length === 1 ? '1 gasto' : `${gastos.length} gastos`}
        </Text>

        {gastos.map((gasto, indice) => (
          <GastoResumen
            key={gasto.id}
            gasto={gasto}
            categoriaNombre={nombreCategoria(gasto.categoriaId)}
            conSeparador={indice > 0}
            onPress={() => onEditarGasto(gasto)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    maxWidth: '90%',
  },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginTop: 2,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  burbuja: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderTopLeftRadius: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  encabezado: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
});
