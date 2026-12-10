import { StyleSheet, Text, View } from 'react-native';

import type { Mensaje } from '@/domain/types';
import { colors, fontSize, radius, spacing } from '@/theme/tokens';

import { AudioBurbuja } from './audio-burbuja';

function horaLocal(iso: string): string {
  const fecha = new Date(iso);
  const horas = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `${horas}:${minutos}`;
}

type Props = {
  mensaje: Mensaje;
};

export function BurbujaMensaje({ mensaje }: Props) {
  return (
    <View style={styles.fila}>
      <View style={styles.burbuja}>
        {mensaje.tipo === 'audio' && mensaje.audioUri ? (
          <>
            <AudioBurbuja uri={mensaje.audioUri} />
            {mensaje.transcripcion ? (
              <Text style={styles.texto}>{mensaje.transcripcion}</Text>
            ) : (
              <Text style={styles.aviso}>
                {mensaje.estadoParseo === 'con_error'
                  ? 'No se pudo transcribir'
                  : 'Transcribiendo…'}
              </Text>
            )}
          </>
        ) : (
          <Text style={styles.texto}>{mensaje.texto}</Text>
        )}
        <Text style={styles.hora}>{horaLocal(mensaje.creadoEn)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    alignItems: 'flex-end',
  },
  burbuja: {
    maxWidth: '85%',
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    borderBottomRightRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: spacing.xs,
  },
  texto: {
    color: colors.onPrimary,
    fontSize: fontSize.body,
    lineHeight: 22,
  },
  aviso: {
    color: colors.onPrimary,
    fontSize: 12,
    fontStyle: 'italic',
    opacity: 0.8,
  },
  hora: {
    alignSelf: 'flex-end',
    color: colors.onPrimary,
    fontSize: 11,
    opacity: 0.7,
  },
});
