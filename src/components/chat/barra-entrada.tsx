import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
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
import { colors, fontSize, radius, spacing, touchTarget } from '@/theme/tokens';

/**
 * Voz mono a 16 kHz, que es lo que necesitan los transcriptores y ocupa poco.
 * Se guarda en documentos para que el sistema no la borre.
 */
const OPCIONES_GRABACION = {
  ...RecordingPresets.HIGH_QUALITY,
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 64000,
  directory: 'document' as const,
};

type Props = {
  onEnviar: (texto: string) => Promise<boolean>;
  onEnviarAudio: (uri: string) => Promise<boolean>;
  enviando: boolean;
};

export function BarraEntrada({ onEnviar, onEnviarAudio, enviando }: Props) {
  const [texto, setTexto] = useState('');
  const [grabando, setGrabando] = useState(false);
  const [preparando, setPreparando] = useState(false);

  const recorder = useAudioRecorder(OPCIONES_GRABACION);
  const estadoGrabacion = useAudioRecorderState(recorder, 250);

  const finalizando = useRef(false);
  const empezoAGrabar = useRef(false);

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
          'GestCampo necesita permiso para grabar. Podés activarlo en los ajustes del teléfono.',
        );
        return;
      }

      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
      });

      await recorder.prepareToRecordAsync();
      recorder.record();

      empezoAGrabar.current = false;
      setGrabando(true);
    } catch {
      Alert.alert('No se pudo grabar', 'Revisá el micrófono e intentá de nuevo.');
    } finally {
      setPreparando(false);
    }
  };

  const finalizarGrabacion = useCallback(async () => {
    if (finalizando.current) return;
    finalizando.current = true;

    try {
      // Se lee antes de detener: después del stop el contador puede volver a 0.
      const duracion = Math.round(recorder.currentTime * 1000);
      if (recorder.isRecording) await recorder.stop();
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
      });

      const uri = recorder.uri;
      const revision = validarGrabacion(duracion);

      if (!revision.valida) {
        if (uri) {
          await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
        }
        Alert.alert(
          revision.motivo === 'muy-corta' ? 'Grabación muy corta' : 'Grabación muy larga',
          revision.motivo === 'muy-corta'
            ? 'Mantené la nota un segundo o más y volvé a intentar.'
            : 'La nota superó los dos minutos.',
        );
        return;
      }

      if (!uri) {
        Alert.alert('No se pudo guardar la nota', 'Intentá de nuevo.');
        return;
      }

      const guardada = await onEnviarAudio(uri);
      if (!guardada) {
        Alert.alert('No se pudo guardar la nota', 'Intentá de nuevo.');
      }
    } catch {
      Alert.alert('No se pudo guardar la nota', 'Intentá de nuevo.');
    } finally {
      setGrabando(false);
      empezoAGrabar.current = false;
      finalizando.current = false;
    }
  }, [onEnviarAudio, recorder]);

  // Corta sola a los dos minutos, sin depender de que la persona se acuerde.
  useEffect(() => {
    if (!grabando) return undefined;

    const temporizador = setTimeout(() => {
      void finalizarGrabacion();
    }, DURACION_MAXIMA_MS);

    return () => clearTimeout(temporizador);
  }, [grabando, finalizarGrabacion]);

  // Si el sistema detiene la grabación (una llamada, por ejemplo), se cierra
  // igual y no queda la barra colgada.
  useEffect(() => {
    if (estadoGrabacion.isRecording) {
      empezoAGrabar.current = true;
      return;
    }

    if (grabando && empezoAGrabar.current) {
      void finalizarGrabacion();
    }
  }, [estadoGrabacion.isRecording, grabando, finalizarGrabacion]);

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
            Grabando {formatearDuracion(estadoGrabacion.durationMillis)} · tocá
            para detener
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
