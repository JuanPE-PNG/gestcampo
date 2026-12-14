import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AudioModule,
  setAudioModeAsync,
  useAudioStream,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  DURACION_MAXIMA_MS,
  formatearDuracion,
  validarGrabacion,
} from '@/domain/voz';
import type { InfoAudio } from '@/services/captura';
import { colors, fontSize, radius, spacing, touchTarget } from '@/theme/tokens';

/**
 * Whisper necesita WAV de 16 kHz mono. El stream entrega PCM y lo escribe en
 * un WAV que se guarda en documentos para que el sistema no lo borre.
 */
const STREAM_AUDIO = {
  sampleRate: 16000,
  channels: 1,
  encoding: 'int16' as const,
};

type Props = {
  onEnviar: (texto: string) => Promise<boolean>;
  onEnviarAudio: (uri: string, info: InfoAudio) => Promise<boolean>;
  enviando: boolean;
};

export function BarraEntrada({ onEnviar, onEnviarAudio, enviando }: Props) {
  const [texto, setTexto] = useState('');
  const [grabando, setGrabando] = useState(false);
  const [preparando, setPreparando] = useState(false);
  const [transcurrido, setTranscurrido] = useState(0);

  const { stream } = useAudioStream(STREAM_AUDIO);

  const finalizando = useRef(false);
  const inicio = useRef(0);

  const puedeEnviar = texto.trim().length > 0 && !enviando;

  const enviar = async () => {
    if (!puedeEnviar) return;
    const guardado = await onEnviar(texto.trim());
    if (guardado) setTexto('');
  };

  const iniciarGrabacion = async () => {
    if (grabando || preparando || enviando) return;
    setPreparando(true);

    try {
      const permiso = await AudioModule.requestRecordingPermissionsAsync();
      if (!permiso.granted) {
        Alert.alert(
          'Micrófono',
          'GestCampo necesita permiso para grabar. Puedes activarlo en los ajustes del teléfono.',
        );
        return;
      }

      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
      });

      await stream.start();
      await stream.startFileRecordingAsync({
        directory: 'document',
        format: 'wav',
      });

      inicio.current = Date.now();
      setTranscurrido(0);
      setGrabando(true);
    } catch {
      if (stream.isStreaming) stream.stop();
      Alert.alert('No se pudo grabar', 'Revisa el micrófono e intenta de nuevo.');
    } finally {
      setPreparando(false);
    }
  };

  const finalizarGrabacion = useCallback(async () => {
    if (finalizando.current || !grabando) return;
    finalizando.current = true;

    try {
      const resultado = await stream.stopFileRecordingAsync();
      stream.stop();
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
      });

      const duracion = Math.round((resultado?.duration ?? 0) * 1000);
      const revision = validarGrabacion(duracion);

      if (!revision.valida) {
        Alert.alert(
          revision.motivo === 'muy-corta' ? 'Grabación muy corta' : 'Grabación muy larga',
          revision.motivo === 'muy-corta'
            ? 'Mantén la nota un segundo o más y vuelve a intentar.'
            : 'La nota superó los dos minutos.',
        );
        return;
      }

      if (!resultado?.uri) {
        Alert.alert('No se pudo guardar la nota', 'Intenta de nuevo.');
        return;
      }

      const guardada = await onEnviarAudio(resultado.uri, {
        sampleRate: resultado.sampleRate,
        channels: resultado.channels,
        duration: resultado.duration,
      });
      if (!guardada) {
        Alert.alert('No se pudo guardar la nota', 'Intenta de nuevo.');
      }
    } catch {
      Alert.alert('No se pudo guardar la nota', 'Intenta de nuevo.');
    } finally {
      setGrabando(false);
      finalizando.current = false;
    }
  }, [grabando, onEnviarAudio, stream]);

  // Reloj de la barra de grabación.
  useEffect(() => {
    if (!grabando) return undefined;

    const intervalo = setInterval(() => {
      setTranscurrido(Date.now() - inicio.current);
    }, 250);

    return () => clearInterval(intervalo);
  }, [grabando]);

  // Corta sola a los dos minutos.
  useEffect(() => {
    if (!grabando) return undefined;

    const temporizador = setTimeout(() => {
      void finalizarGrabacion();
    }, DURACION_MAXIMA_MS);

    return () => clearTimeout(temporizador);
  }, [grabando, finalizarGrabacion]);

  // Si la pantalla se va con la grabación abierta, se suelta el micrófono.
  useEffect(
    () => () => {
      if (stream.isStreaming) stream.stop();
    },
    [stream],
  );

  return (
    <View style={styles.contenedor}>
      {grabando ? (
        <Pressable
          onPress={() => {
            void finalizarGrabacion();
          }}
          accessibilityRole="button"
          accessibilityLabel="Detener grabación"
          style={styles.grabacion}>
          <View style={styles.puntoGrabacion} />
          <Text style={styles.grabacionTexto}>
            Grabando {formatearDuracion(transcurrido)} · toca para detener
          </Text>
        </Pressable>
      ) : (
        <>
          <Pressable
            onPress={iniciarGrabacion}
            disabled={preparando || enviando}
            accessibilityRole="button"
            accessibilityLabel="Grabar nota de voz"
            style={[
              styles.botonMicrofono,
              (preparando || enviando) && styles.botonInactivo,
            ]}>
            {preparando ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Ionicons name="mic-outline" size={22} color={colors.primary} />
            )}
          </Pressable>

          <TextInput
            value={texto}
            onChangeText={setTexto}
            placeholder="Ej: aceite 45.000"
            placeholderTextColor={colors.textMuted}
            style={styles.entrada}
            multiline
            maxLength={500}
            editable={!enviando}
            accessibilityLabel="Mensaje"
          />

          <Pressable
            onPress={enviar}
            disabled={!puedeEnviar}
            accessibilityRole="button"
            accessibilityLabel="Enviar mensaje"
            style={[styles.boton, !puedeEnviar && styles.botonInactivo]}>
            {enviando ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Ionicons name="send" size={20} color={colors.onPrimary} />
            )}
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  entrada: {
    flex: 1,
    minHeight: touchTarget,
    maxHeight: 120,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    color: colors.text,
    fontSize: fontSize.body,
    lineHeight: 22,
  },
  boton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: touchTarget / 2,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonMicrofono: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: touchTarget / 2,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonInactivo: {
    opacity: 0.4,
  },
  grabacion: {
    flex: 1,
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: '#FDE8E8',
    paddingHorizontal: spacing.lg,
  },
  puntoGrabacion: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.danger,
  },
  grabacionTexto: {
    flex: 1,
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
});
