import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EditorGasto } from '@/components/chat/editor-gasto';
import { GastoDia } from '@/components/dias/gasto-dia';
import type { CambiosGasto } from '@/data/gastos-repositorio';
import { formatearDia, formatearFechaLarga } from '@/domain/fechas';
import { formatearMonto } from '@/domain/money';
import type { Categoria, Gasto, HistorialGasto } from '@/domain/types';
import {
  cargarGastosDelDia,
  marcarDiaRevisado,
  marcarGastoRevisado,
} from '@/services/dias';
import {
  anularGastoPorId,
  cargarCategorias,
  cargarHistorial,
  editarGasto,
} from '@/services/gastos';
import { useSync } from '@/sync/SyncProvider';
import { colors, fontSize, radius, spacing } from '@/theme/tokens';

type Filtro = 'todos' | 'pendientes' | 'sin-monto' | 'anulados';

const FILTROS: { id: Filtro; nombre: string }[] = [
  { id: 'todos', nombre: 'Todos' },
  { id: 'pendientes', nombre: 'Pendientes' },
  { id: 'sin-monto', nombre: 'Sin monto' },
  { id: 'anulados', nombre: 'Anulados' },
];

export default function DiaScreen() {
  const parametros = useLocalSearchParams<{ fecha?: string }>();
  const fechaDia =
    typeof parametros.fecha === 'string' ? parametros.fecha : '';

  const { refrescar } = useSync();

  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [seleccionado, setSeleccionado] = useState<Gasto | null>(null);
  const [historial, setHistorial] = useState<HistorialGasto[]>([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let activo = true;

    async function cargarDia() {
      try {
        const [gastosDia, categoriasGuardadas] = await Promise.all([
          cargarGastosDelDia(fechaDia),
          cargarCategorias(),
        ]);
        if (!activo) return;
        setGastos(gastosDia);
        setCategorias(categoriasGuardadas);
        setError(null);
      } catch {
        if (activo) setError('No se pudo cargar el día.');
      } finally {
        if (activo) setCargando(false);
      }
    }

    cargarDia();

    return () => {
      activo = false;
    };
  }, [fechaDia]);

  const recargar = useCallback(async () => {
    const [gastosDia, categoriasGuardadas] = await Promise.all([
      cargarGastosDelDia(fechaDia),
      cargarCategorias(),
    ]);
    setGastos(gastosDia);
    setCategorias(categoriasGuardadas);
    setError(null);
  }, [fechaDia]);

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

  const guardarGasto = async (cambios: CambiosGasto, motivo: string) => {
    if (!seleccionado) return;
    setGuardando(true);
    try {
      const actualizado = await editarGasto(seleccionado.id, cambios, motivo);
      if (!actualizado) return;
      setSeleccionado(null);
      await recargar();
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
      setSeleccionado(null);
      await recargar();
      void refrescar();
    } finally {
      setGuardando(false);
    }
  };

  const revisarGasto = async (gasto: Gasto) => {
    try {
      const actualizado = await marcarGastoRevisado(gasto.id);
      if (!actualizado) return;
      setGastos((anteriores) =>
        anteriores.map((item) =>
          item.id === actualizado.id ? actualizado : item,
        ),
      );
      void refrescar();
    } catch {
      setError('No se pudo marcar el gasto como revisado.');
    }
  };

  const revisarDia = async () => {
    setGuardando(true);
    try {
      await marcarDiaRevisado(fechaDia);
      await recargar();
      void refrescar();
    } catch {
      setError('No se pudo marcar el día como revisado.');
    } finally {
      setGuardando(false);
    }
  };

  const total = gastos
    .filter((gasto) => gasto.estadoCiclo !== 'anulado')
    .reduce((suma, gasto) => suma + (gasto.montoMenor ?? 0), 0);

  const pendientes = gastos.filter(
    (gasto) => gasto.estadoCiclo === 'propuesto',
  ).length;

  const visibles = gastos.filter((gasto) => {
    if (filtro === 'pendientes') return gasto.estadoCiclo === 'propuesto';
    if (filtro === 'sin-monto') return gasto.montoMenor === null;
    if (filtro === 'anulados') return gasto.estadoCiclo === 'anulado';
    return true;
  });

  if (!fechaDia) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centro}>
          <Text style={styles.vacioTitulo}>Día no válido</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.volverTexto}>Volver</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.encabezado}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          style={styles.volver}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <View style={styles.titulos}>
          <Text style={styles.titulo}>{formatearDia(fechaDia)}</Text>
          <Text style={styles.subtitulo}>{formatearFechaLarga(fechaDia)}</Text>
        </View>
      </View>

      {cargando ? (
        <View style={styles.centro}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <>
          <View style={styles.resumen}>
            <Text style={styles.resumenLabel}>Total del día</Text>
            <Text style={styles.resumenMonto}>{formatearMonto(total)}</Text>
            <Text style={styles.resumenDetalle}>
              {gastos.length} {gastos.length === 1 ? 'gasto' : 'gastos'} ·{' '}
              {pendientes} sin revisar
            </Text>

            {pendientes > 0 ? (
              <Pressable
                onPress={revisarDia}
                disabled={guardando}
                accessibilityRole="button"
                style={styles.botonDia}>
                <Ionicons
                  name="checkmark-done"
                  size={18}
                  color={colors.onPrimary}
                />
                <Text style={styles.botonDiaTexto}>
                  Marcar día como revisado
                </Text>
              </Pressable>
            ) : null}
          </View>

          {error ? (
            <View style={styles.error}>
              <Text style={styles.errorTexto}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.filtros}>
            {FILTROS.map((opcion) => {
              const activo = filtro === opcion.id;
              return (
                <Pressable
                  key={opcion.id}
                  onPress={() => setFiltro(opcion.id)}
                  style={[styles.chip, activo && styles.chipActivo]}>
                  <Text
                    style={[
                      styles.chipTexto,
                      activo && styles.chipTextoActivo,
                    ]}>
                    {opcion.nombre}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <FlatList
            data={visibles}
            keyExtractor={(gasto) => gasto.id}
            renderItem={({ item }) => (
              <GastoDia
                gasto={item}
                categoriaNombre={nombreCategoria(item.categoriaId)}
                onPress={() => abrirEditor(item)}
                onRevisar={() => revisarGasto(item)}
              />
            )}
            contentContainerStyle={styles.lista}
            ListEmptyComponent={
              <View style={styles.centro}>
                <Text style={styles.vacioTitulo}>No hay gastos acá</Text>
                <Text style={styles.vacioTexto}>
                  Probá con otro filtro o anotá un gasto nuevo.
                </Text>
              </View>
            }
          />
        </>
      )}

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  volver: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volverTexto: {
    color: colors.primary,
    fontSize: fontSize.body,
    fontWeight: '700',
    marginTop: spacing.sm,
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
  resumen: {
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    gap: 2,
  },
  resumenLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  resumenMonto: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '700',
  },
  resumenDetalle: {
    color: colors.textMuted,
    fontSize: 13,
  },
  botonDia: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
  },
  botonDiaTexto: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  filtros: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  chip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  chipActivo: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipTexto: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextoActivo: {
    color: colors.onPrimary,
  },
  lista: {
    padding: spacing.lg,
    gap: spacing.sm,
    flexGrow: 1,
  },
  error: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: '#FDE8E8',
  },
  errorTexto: {
    color: colors.danger,
    fontSize: 13,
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
});
