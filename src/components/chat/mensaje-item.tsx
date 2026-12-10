import { StyleSheet, View } from 'react-native';

import type { Gasto, Mensaje } from '@/domain/types';
import { spacing } from '@/theme/tokens';

import { BurbujaMensaje } from './burbuja-mensaje';
import { RespuestaGastos } from './respuesta-gastos';

type Props = {
  mensaje: Mensaje;
  gastos: Gasto[];
  transcribiendo: boolean;
  nombreCategoria: (categoriaId: string | null) => string;
  onEditarGasto: (gasto: Gasto) => void;
  onReintentarTranscripcion: () => void;
};

export function MensajeItem({
  mensaje,
  gastos,
  transcribiendo,
  nombreCategoria,
  onEditarGasto,
  onReintentarTranscripcion,
}: Props) {
  return (
    <View style={styles.bloque}>
      <BurbujaMensaje
        mensaje={mensaje}
        transcribiendo={transcribiendo}
        onReintentar={onReintentarTranscripcion}
      />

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
