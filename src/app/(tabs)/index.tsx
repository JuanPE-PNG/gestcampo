import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BarraEntrada } from '@/components/chat/barra-entrada';
import { BurbujaMensaje } from '@/components/chat/burbuja-mensaje';
import type { Mensaje } from '@/domain/types';
import { cargarMensajes, enviarMensaje } from '@/services/captura';
import { colors, fontSize, radius, spacing } from '@/theme/tokens';

export default function ChatScreen() {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargarInicial() {
      try {
        const guardados = await cargarMensajes();
        if (!activo) return;
        setMensajes(guardados);
        setError(null);
      } catch {
        if (activo) {
          setError('No se pudieron cargar los mensajes guardados.');
        }
      } finally {
        if (activo) setCargando(false);
      }
    }

    cargarInicial();

    return () => {
      activo = false;
    };
  }, []);

  const reintentar = useCallback(async () => {
    setCargando(true);
    try {
      const guardados = await cargarMensajes();
      setMensajes(guardados);
      setError(null);
    } catch {
      setError('No se pudieron cargar los mensajes guardados.');
    } finally {
      setCargando(false);
    }
  }, []);

  const enviar = async (texto: string): Promise<boolean> => {
    setEnviando(true);
    try {
      const mensaje = await enviarMensaje(texto);
      setMensajes((anteriores) => [mensaje, ...anteriores]);
      setError(null);
      return true;
    } catch {
      setError('No se pudo guardar el mensaje. Intentá de nuevo.');
      return false;
    } finally {
      setEnviando(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.encabezado}>
          <View style={styles.titulos}>
            <Text style={styles.titulo}>Chat</Text>
            <Text style={styles.subtitulo}>
              Se guarda en el teléfono. Sin internet.
            </Text>
          </View>
          {mensajes.length > 0 ? (
            <Text style={styles.contador}>{mensajes.length}</Text>
          ) : null}
        </View>

        {error ? (
          <View style={styles.error}>
            <Text style={styles.errorTexto}>{error}</Text>
            <Pressable onPress={reintentar} accessibilityRole="button">
              <Text style={styles.reintentar}>Reintentar</Text>
            </Pressable>
          </View>
        ) : null}

        {cargando ? (
          <View style={styles.centro}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : mensajes.length === 0 ? (
          <View style={styles.centro}>
            <Ionicons
              name="chatbubbles-outline"
              size={44}
              color={colors.textMuted}
            />
            <Text style={styles.vacioTitulo}>Todavía no hay mensajes</Text>
            <Text style={styles.vacioTexto}>
              Escribí abajo lo que se gastó. Se guarda al instante, aunque no
              haya señal.
            </Text>
          </View>
        ) : (
          <FlatList
            data={mensajes}
            inverted
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <BurbujaMensaje mensaje={item} />}
            contentContainerStyle={styles.lista}
            keyboardShouldPersistTaps="handled"
          />
        )}

        <BarraEntrada onEnviar={enviar} enviando={enviando} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  titulos: {
    flex: 1,
    gap: 2,
  },
  titulo: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '700',
  },
  subtitulo: {
    color: colors.textMuted,
    fontSize: 13,
  },
  contador: {
    minWidth: 32,
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: fontSize.caption,
    fontWeight: '700',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    overflow: 'hidden',
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: '#FDE8E8',
  },
  errorTexto: {
    flex: 1,
    color: colors.danger,
    fontSize: 13,
  },
  reintentar: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.xxl,
  },
  vacioTitulo: {
    color: colors.text,
    fontSize: fontSize.subtitle,
    fontWeight: '600',
  },
  vacioTexto: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    lineHeight: 22,
    textAlign: 'center',
  },
  lista: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
});
