import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatearDuracion } from '@/domain/voz';
import { colors, spacing } from '@/theme/tokens';

/**
 * Reproductor de una nota de voz dentro de la burbuja. Se separa porque el
 * hook del reproductor no puede ser condicional.
 */
export function AudioBurbuja({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri);
  const estado = useAudioPlayerStatus(player);

  const duracion = Number.isFinite(estado.duration) ? estado.duration * 1000 : 0;

  const alternar = () => {
    if (estado.playing) {
      player.pause();
      return;
    }

    void player.seekTo(0);
    player.play();
  };

  return (
    <View style={styles.fila}>
      <Pressable
        onPress={alternar}
        accessibilityRole="button"
        accessibilityLabel={estado.playing ? 'Pausar nota de voz' : 'Reproducir nota de voz'}
        style={styles.boton}>
        <Ionicons
          name={estado.playing ? 'pause' : 'play'}
          size={18}
          color={colors.primary}
        />
      </Pressable>

      <View style={styles.datos}>
        <Text style={styles.etiqueta}>Nota de voz</Text>
        <Text style={styles.duracion}>
          {estado.playing
            ? formatearDuracion(estado.currentTime * 1000)
            : formatearDuracion(duracion)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minWidth: 180,
  },
  boton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.onPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datos: {
    flex: 1,
    gap: 1,
  },
  etiqueta: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  duracion: {
    color: colors.onPrimary,
    fontSize: 11,
    opacity: 0.75,
  },
});
