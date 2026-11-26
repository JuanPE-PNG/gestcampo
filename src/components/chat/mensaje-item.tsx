import { StyleSheet, View } from 'react-native';

import type { Gasto, Mensaje } from '@/domain/types';
import { spacing } from '@/theme/tokens';

import { BurbujaMensaje } from './burbuja-mensaje';
import { GastoResumen } from './gasto-resumen';

type Props = {
  mensaje: Mensaje;
  gastos: Gasto[];
  nombreCategoria: (categoriaId: string | null) => string;
  onEditarGasto: (gasto: Gasto) => void;
};

export function MensajeItem({
  mensaje,
  gastos,
  nombreCategoria,
  onEditarGasto,
}: Props) {
  return (
    <View style={styles.bloque}>
      <BurbujaMensaje mensaje={mensaje} />

      {gastos.length > 0 ? (
        <View style={styles.gastos}>
          {gastos.map((gasto) => (
            <GastoResumen
              key={gasto.id}
              gasto={gasto}
              categoriaNombre={nombreCategoria(gasto.categoriaId)}
              onPress={() => onEditarGasto(gasto)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bloque: {
    gap: spacing.xs,
  },
  gastos: {
    gap: spacing.xs,
  },
});
