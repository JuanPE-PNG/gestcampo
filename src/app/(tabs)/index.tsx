import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BarraEntrada } from '@/components/chat/barra-entrada';
import { EditorGasto } from '@/components/chat/editor-gasto';
import { MensajeItem } from '@/components/chat/mensaje-item';
import type { CambiosGasto } from '@/data/gastos-repositorio';
import type { Categoria, Gasto, HistorialGasto, Mensaje } from '@/domain/types';
import { enviarMensaje, guardarNotaDeVoz } from '@/services/captura';
import { procesarNotaDeVoz } from '@/services/voz';
import { cargarChat, iniciarChatNuevo } from '@/services/chat';
import {
  anularGastoPorId,
  cargarCategorias,
  cargarGastos,
  cargarHistorial,
  editarGasto,
} from '@/services/gastos';
import { SyncBar } from '@/sync/SyncBar';
import { useSync } from '@/sync/SyncProvider';
import { colors, fontSize, radius, spacing } from '@/theme/tokens';

function agruparPorMensaje(gastos: Gasto[]): Record<string, Gasto[]> {
  const mapa: Record<string, Gasto[]> = {};
  for (const gasto of gastos) {
    (mapa[gasto.mensajeId] ??= []).push(gasto);
  }
  return mapa;
}

export default function ChatScreen() {
  const { refrescar } = useSync();
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [gastosPorMensaje, setGastosPorMensaje] = useState<
    Record<string, Gasto[]>
  >({});
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [seleccionado, setSeleccionado] = useState<Gasto | null>(null);
  const [historial, setHistorial] = useState<HistorialGasto[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [transcribiendo, setTranscribiendo] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let activo = true;

      async function cargarInicial() {
        try {
          const [mensajesGuardados, gastosGuardados, categoriasGuardadas] =
            await Promise.all([
              cargarChat(),
              cargarGastos(),
              cargarCategorias(),
            ]);
          if (!activo) return;
          setMensajes(mensajesGuardados);
          setGastosPorMensaje(agruparPorMensaje(gastosGuardados));
          setCategorias(categoriasGuardadas);
          setError(null);
        } catch {
          if (activo) {
            setError('No se pudieron cargar los datos guardados.');
          }
        } finally {
          if (activo) setCargando(false);
        }
      }

      cargarInicial();

      return () => {
        activo = false;
      };
    }, []),
  );

  const reintentar = useCallback(async () => {
    setCargando(true);
    try {
      const [mensajesGuardados, gastosGuardados, categoriasGuardadas] =
        await Promise.all([
          cargarChat(),
          cargarGastos(),
          cargarCategorias(),
        ]);
      setMensajes(mensajesGuardados);
      setGastosPorMensaje(agruparPorMensaje(gastosGuardados));
      setCategorias(categoriasGuardadas);
      setError(null);
    } catch {
      setError('No se pudieron cargar los datos guardados.');
    } finally {
      setCargando(false);
    }
  }, []);

  const nuevoChat = async () => {
    await iniciarChatNuevo();
    setMensajes([]);
    setGastosPorMensaje({});
  };

  const enviar = async (texto: string): Promise<boolean> => {
    setEnviando(true);
    try {
      const { mensaje, gastos } = await enviarMensaje(texto);
      setMensajes((anteriores) => [mensaje, ...anteriores]);
      setGastosPorMensaje((anteriores) => ({
        ...anteriores,
        [mensaje.id]: gastos,
      }));
      setError(null);
      void refrescar();
      return true;
    } catch {
      setError('No se pudo guardar el mensaje. Intentá de nuevo.');
      return false;
    } finally {
      setEnviando(false);
    }
  };

  const enviarAudio = async (uri: string): Promise<boolean> => {
    setEnviando(true);
    try {
      const { mensaje } = await guardarNotaDeVoz(uri);
      setMensajes((anteriores) => [mensaje, ...anteriores]);
      setError(null);
      void refrescar();

      // La transcripción puede tardar: se hace después de guardar y sin
      // bloquear el chat. Si falla, la nota queda igual.
      void transcribirEnSegundoPlano(mensaje);

      return true;
    } catch {
      setError('No se pudo guardar la nota de voz. Intentá de nuevo.');
      return false;
    } finally {
      setEnviando(false);
    }
  };

  const transcribirEnSegundoPlano = async (
    mensaje: Mensaje,
    avisar = false,
  ) => {
    setTranscribiendo((anteriores) =>
      anteriores.includes(mensaje.id) ? anteriores : [...anteriores, mensaje.id],
    );

    try {
      const { mensaje: actualizado, gastos } = await procesarNotaDeVoz(mensaje);

      setMensajes((anteriores) =>
        anteriores.map((item) =>
          item.id === mensaje.id ? actualizado : item,
        ),
      );
      setGastosPorMensaje((anteriores) => ({
        ...anteriores,
        [mensaje.id]: gastos,
      }));
      void refrescar();
    } catch (e) {
      setMensajes((anteriores) =>
        anteriores.map((item) =>
          item.id === mensaje.id
            ? { ...item, estadoParseo: 'con_error' as const }
            : item,
        ),
      );

      if (avisar) {
        Alert.alert(
          'No se pudo transcribir',
          e instanceof Error ? e.message : 'Intentá de nuevo.',
        );
      }
    } finally {
      setTranscribiendo((anteriores) =>
        anteriores.filter((id) => id !== mensaje.id),
      );
    }
  };

  const nombreCategoria = (categoriaId: string | null): string =>
    categorias.find((categoria) => categoria.id === categoriaId)?.nombre ??
    'Sin categoría';

  const abrirEditor = useCallback(async (gasto: Gasto) => {
    setSeleccionado(gasto);
    setHistorial([]);
    try {
      setHistorial(await cargarHistorial(gasto.id));
    } catch {
      setHistorial([]);
    }
  }, []);

  const actualizarEnMapa = (gasto: Gasto) => {
    setGastosPorMensaje((anteriores) => ({
      ...anteriores,
      [gasto.mensajeId]: (anteriores[gasto.mensajeId] ?? []).map((item) =>
        item.id === gasto.id ? gasto : item,
      ),
    }));
  };

  const guardarGasto = async (cambios: CambiosGasto, motivo: string) => {
    if (!seleccionado) return;
    setGuardando(true);
    try {
      const actualizado = await editarGasto(seleccionado.id, cambios, motivo);
      if (!actualizado) return;
      actualizarEnMapa(actualizado);
      setSeleccionado(null);
      void refrescar();
    } finally {
      setGuardando(false);
    }
  };

  const anularGasto = async (motivo: string) => {
    if (!seleccionado) return;
    setGuardando(true);
    try {
      const actualizado = await anularGastoPorId(seleccionado.id, motivo);
      if (!actualizado) return;
      actualizarEnMapa(actualizado);
      setSeleccionado(null);
      void refrescar();
    } finally {
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <View style={styles.encabezado}>
          <View style={styles.titulos}>
            <Text style={styles.titulo}>Chat</Text>
            <Text style={styles.subtitulo}>
              Se guarda en el teléfono. Sin internet.
            </Text>
          </View>
          <View style={styles.derechaHeader}>
            {mensajes.length > 0 ? (
              <Text style={styles.contador}>{mensajes.length}</Text>
            ) : null}
            <Pressable
              onPress={nuevoChat}
              accessibilityRole="button"
              accessibilityLabel="Nuevo chat"
              style={styles.botonNuevo}>
              <Ionicons name="add" size={16} color={colors.primary} />
              <Text style={styles.botonNuevoTexto}>Nuevo</Text>
            </Pressable>
          </View>
        </View>

        <SyncBar />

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
            renderItem={({ item }) => (
              <MensajeItem
                mensaje={item}
                gastos={gastosPorMensaje[item.id] ?? []}
                transcribiendo={transcribiendo.includes(item.id)}
                nombreCategoria={nombreCategoria}
                onEditarGasto={abrirEditor}
                onReintentarTranscripcion={() => {
                  void transcribirEnSegundoPlano(item, true);
                }}
              />
            )}
            contentContainerStyle={styles.lista}
            keyboardShouldPersistTaps="handled"
          />
        )}

        <BarraEntrada
          onEnviar={enviar}
          onEnviarAudio={enviarAudio}
          enviando={enviando}
        />

        {seleccionado ? (
          <EditorGasto
            key={seleccionado.id}
            gasto={seleccionado}
            categorias={categorias}
            historial={historial}
            guardando={guardando}
            onCerrar={() => setSeleccionado(null)}
            onGuardar={guardarGasto}
            onAnular={anularGasto}
          />
        ) : null}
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
  derechaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  botonNuevo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  botonNuevoTexto: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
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
