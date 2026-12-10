import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Mensaje } from '@/domain/types';
import { notaSinTranscribir } from '@/domain/voz';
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
  transcribiendo?: boolean;
  onReintentar?: () => void;
};

export function BurbujaMensaje({
  mensaje,
  transcribiendo = false,
  onReintentar,
}: Props) {
  return (
    <View style={styles.fila}>
      <View style={styles.burbuja}>
        {mensaje.tipo === 'audio' && mensaje.audioUri ? (
          <>
            <AudioBurbuja uri={mensaje.audioUri} />
            {mensaje.transcripcion ? (
              <Text style={styles.texto}>{mensaje.transcripcion}</Text>
            ) : transcribiendo ? (
              <Text style={styles.aviso}>Transcribiendo…</Text>
            ) : (
              <View style={styles.sinTranscribir}>
                <Text style={styles.aviso}>
                  {mensaje.estadoParseo === 'con_error'
                    ? 'No se pudo transcribir'
                    : 'Sin transcribir'}
                </Text>
                {notaSinTranscribir(mensaje) && onReintentar ? (
                  <Pressable
                    onPress={onReintentar}
                    accessibilityRole="button"
                    accessibilityLabel="Reintentar transcripción">
                    <Text style={styles.reintentar}>Reintentar</Text>
                  </Pressable>
                ) : null}
              </View>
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
  sinTranscribir: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  reintentar: {
    color: colors.onPrimary,
    fontSize: 12,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  hora: {
    alignSelf: 'flex-end',
    color: colors.onPrimary,
    fontSize: 11,
    opacity: 0.7,
  },
});
