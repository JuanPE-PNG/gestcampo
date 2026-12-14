import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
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
import { SelectorChats } from '@/components/chat/selector-chats';
import { Aviso } from '@/components/ui/aviso';
import { Cargando, EstadoVacio } from '@/components/ui/estado';
import type { CambiosGasto } from '@/data/gastos-repositorio';
import { itemsDeChat } from '@/domain/chat';
import { formatearDia } from '@/domain/fechas';
import type { Categoria, Gasto, HistorialGasto, Mensaje } from '@/domain/types';
import { enviarMensaje, guardarNotaDeVoz, type InfoAudio } from '@/services/captura';
import { procesarNotaDeVoz } from '@/services/voz';
import {
  cargarChat,
  cargarMensajesDelSegmento,
  cargarSegmentosDelDia,
  iniciarChatNuevo,
  type SegmentoChat,
} from '@/services/chat';
import {
  anularGastoPorId,
  cargarCategorias,
  cargarGastos,
  cargarHistorial,
  editarGasto,
} from '@/services/gastos';
import { SyncBar } from '@/sync/SyncBar';
import { useSync } from '@/sync/SyncProvider';
import { aviso, exito, toque } from '@/lib/haptica';
import { colors, fontSize, radius, spacing } from '@/theme/tokens';
import { estadoModelo } from '@/voz/modelo';

function agruparPorMensaje(gastos: Gasto[]): Record<string, Gasto[]> {
  const mapa: Record<string, Gasto[]> = {};
  for (const gasto of gastos) {
    (mapa[gasto.mensajeId] ??= []).push(gasto);
  }
  return mapa;
}

function horaDe(iso: string): string {
  const fecha = new Date(iso);
  return `${String(fecha.getHours()).padStart(2, '0')}:${String(
    fecha.getMinutes(),
  ).padStart(2, '0')}`;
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
  const [segmentos, setSegmentos] = useState<SegmentoChat[]>([]);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [segmentoVisto, setSegmentoVisto] = useState<SegmentoChat | null>(null);
  const [modeloListo, setModeloListo] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let activo = true;

      async function cargarInicial() {
        try {
          const [
            mensajesGuardados,
            gastosGuardados,
            categoriasGuardadas,
            estadoVoz,
          ] = await Promise.all([
            cargarChat(),
            cargarGastos(),
            cargarCategorias(),
            estadoModelo().catch(() => null),
          ]);
          if (!activo) return;
          setMensajes(mensajesGuardados);
          setGastosPorMensaje(agruparPorMensaje(gastosGuardados));
          setCategorias(categoriasGuardadas);
          setModeloListo(estadoVoz?.descargado ?? false);
          setSegmentoVisto(null);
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
      const [
        mensajesGuardados,
        gastosGuardados,
        categoriasGuardadas,
        estadoVoz,
      ] = await Promise.all([
        cargarChat(),
        cargarGastos(),
        cargarCategorias(),
        estadoModelo().catch(() => null),
      ]);
      setMensajes(mensajesGuardados);
      setGastosPorMensaje(agruparPorMensaje(gastosGuardados));
      setCategorias(categoriasGuardadas);
      setModeloListo(estadoVoz?.descargado ?? false);
      setError(null);
    } catch {
      setError('No se pudieron cargar los datos guardados.');
    } finally {
      setCargando(false);
    }
  }, []);

  const nuevoChat = async () => {
    await iniciarChatNuevo();
    setSegmentoVisto(null);
    setMensajes([]);
    setGastosPorMensaje({});
  };

  const abrirSelector = async () => {
    try {
      setSegmentos(await cargarSegmentosDelDia());
      setSelectorAbierto(true);
    } catch {
      setError('No se pudieron cargar los chats de hoy.');
    }
  };

  const elegirSegmento = async (segmento: SegmentoChat) => {
    setSelectorAbierto(false);

    if (segmento.actual) {
      setSegmentoVisto(null);
      await reintentar();
      return;
    }

    try {
      setCargando(true);
      const [delSegmento, gastosGuardados] = await Promise.all([
        cargarMensajesDelSegmento(segmento),
        cargarGastos(),
      ]);

      setMensajes(delSegmento);
      setGastosPorMensaje(agruparPorMensaje(gastosGuardados));
      setSegmentoVisto(segmento);
      setError(null);
    } catch {
      setError('No se pudo abrir ese chat.');
    } finally {
      setCargando(false);
    }
  };

  const volverAlActual = () => {
    setSegmentoVisto(null);
    void reintentar();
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
      exito();
      return true;
    } catch {
      setError('No se pudo guardar el mensaje. Intenta de nuevo.');
      aviso();
      return false;
    } finally {
      setEnviando(false);
    }
  };

  const enviarAudio = async (
    uri: string,
    info: InfoAudio,
  ): Promise<boolean> => {
    setEnviando(true);
    try {
      const { mensaje } = await guardarNotaDeVoz(uri, info);
      setMensajes((anteriores) => [mensaje, ...anteriores]);
      setError(null);
      void refrescar();
      toque();

      // La transcripción puede tardar: se hace después de guardar y sin
      // bloquear el chat. Si falla, la nota queda igual.
      void transcribirEnSegundoPlano(mensaje);

      return true;
    } catch {
      setError('No se pudo guardar la nota de voz. Intenta de nuevo.');
      aviso();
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
          e instanceof Error ? e.message : 'Intenta de nuevo.',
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

  const items = itemsDeChat(mensajes);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <View style={styles.encabezado}>
          <View style={styles.titulos}>
            <Text accessibilityRole="header" style={styles.titulo}>
              Chat
            </Text>
            <Text style={styles.subtitulo}>
              Se guarda en el teléfono. Sin internet.
            </Text>
          </View>
          <View style={styles.derechaHeader}>
            {mensajes.length > 0 ? (
              <Text style={styles.contador}>{mensajes.length}</Text>
            ) : null}
            <Pressable
              onPress={abrirSelector}
              accessibilityRole="button"
              accessibilityLabel="Ver chats de hoy"
              style={styles.botonNuevo}>
              <Ionicons name="time-outline" size={16} color={colors.primary} />
              <Text style={styles.botonNuevoTexto}>Chats</Text>
            </Pressable>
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

        {segmentoVisto ? (
          <View style={styles.banner}>
            <Aviso
              tipo="info"
              texto={`Estás viendo el chat de ${horaDe(segmentoVisto.desde)}.`}
              accion={{ titulo: 'Volver al actual', onPress: volverAlActual }}
            />
          </View>
        ) : null}

        {error ? (
          <View style={styles.banner}>
            <Aviso
              tipo="error"
              texto={error}
              accion={{ titulo: 'Reintentar', onPress: reintentar }}
            />
          </View>
        ) : null}

        {!modeloListo &&
        mensajes.some(
          (mensaje) => mensaje.tipo === 'audio' && !mensaje.transcripcion,
        ) ? (
          <View style={styles.banner}>
            <Aviso
              tipo="aviso"
              texto="Para transcribir las notas de voz, descarga el modelo en Ajustes."
              accion={{
                titulo: 'Ir a Ajustes',
                onPress: () => router.push('/ajustes'),
              }}
            />
          </View>
        ) : null}

        {cargando ? (
          <Cargando texto="Cargando el chat…" />
        ) : mensajes.length === 0 ? (
          <EstadoVacio
            icono="chatbubbles-outline"
            titulo="Todavía no hay mensajes"
            texto="Escribe abajo lo que se gastó. Se guarda al instante, aunque no haya señal."
          />
        ) : (
          <FlatList
            data={items}
            inverted
            keyExtractor={(item) =>
              item.tipo === 'mensaje' ? item.mensaje.id : `fecha-${item.fecha}`
            }
            renderItem={({ item }) =>
              item.tipo === 'fecha' ? (
                <View style={styles.separadorFechaCaja}>
                  <Text style={styles.separadorFecha}>
                    {formatearDia(item.fecha)}
                  </Text>
                </View>
              ) : (
                <MensajeItem
                  mensaje={item.mensaje}
                  gastos={gastosPorMensaje[item.mensaje.id] ?? []}
                  transcribiendo={transcribiendo.includes(item.mensaje.id)}
                  nombreCategoria={nombreCategoria}
                  onEditarGasto={abrirEditor}
                  onReintentarTranscripcion={() => {
                    void transcribirEnSegundoPlano(item.mensaje, true);
                  }}
                />
              )
            }
            contentContainerStyle={styles.lista}
            keyboardShouldPersistTaps="handled"
          />
        )}

        {segmentoVisto ? null : (
          <BarraEntrada
            onEnviar={enviar}
            onEnviarAudio={enviarAudio}
            enviando={enviando}
          />
        )}

        <SelectorChats
          visible={selectorAbierto}
          segmentos={segmentos}
          onCerrar={() => setSelectorAbierto(false)}
          onElegir={elegirSegmento}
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
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  botonNuevoTexto: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  banner: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  separadorFechaCaja: {
    alignSelf: 'center',
    backgroundColor: colors.background,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  separadorFecha: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  lista: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
});
