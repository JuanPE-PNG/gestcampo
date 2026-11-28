import { StyleSheet, View } from 'react-native';

import type { Gasto, Mensaje } from '@/domain/types';
import { spacing } from '@/theme/tokens';

import { BurbujaMensaje } from './burbuja-mensaje';
import { RespuestaGastos } from './respuesta-gastos';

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
        <RespuestaGastos
          gastos={gastos}
          nombreCategoria={nombreCategoria}
          onEditarGasto={onEditarGasto}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bloque: {
    gap: spacing.xs,
  },
});
