import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EditorGasto } from '@/components/chat/editor-gasto';
import { GastoDia } from '@/components/dias/gasto-dia';
import { Aviso } from '@/components/ui/aviso';
import { Boton } from '@/components/ui/boton';
import { Cargando, EstadoVacio } from '@/components/ui/estado';
import { Tarjeta } from '@/components/ui/tarjeta';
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
import { exito } from '@/lib/haptica';
import { colors, fontSize, fontWeight, lineHeight, radius, spacing } from '@/theme/tokens';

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
      exito();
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
      exito();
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
        <EstadoVacio
          icono="alert-circle-outline"
          titulo="Día no válido"
          texto="No pudimos leer la fecha. Vuelve atrás y elige un día de la lista."
        />
        <View style={styles.accionVolver}>
          <Boton
            titulo="Volver"
            variante="secundario"
            onPress={() => router.back()}
          />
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
          <Text accessibilityRole="header" style={styles.titulo}>
            {formatearDia(fechaDia)}
          </Text>
          <Text style={styles.subtitulo}>{formatearFechaLarga(fechaDia)}</Text>
        </View>
      </View>

      {cargando ? (
        <Cargando texto="Cargando el día…" />
      ) : (
        <>
          <Tarjeta estilo={styles.resumen}>
            <Text style={styles.resumenLabel}>Total del día</Text>
            <Text
              accessible
              accessibilityLabel={`Total del día: ${formatearMonto(total)}`}
              style={styles.resumenMonto}>
              {formatearMonto(total)}
            </Text>
            <Text style={styles.resumenDetalle}>
              {gastos.length} {gastos.length === 1 ? 'gasto' : 'gastos'} ·{' '}
              {pendientes} sin revisar
            </Text>

            {pendientes > 0 ? (
              <Boton
                titulo="Marcar día como revisado"
                icono="checkmark-done"
                cargando={guardando}
                deshabilitado={guardando}
                onPress={revisarDia}
                estilo={styles.botonDia}
              />
            ) : null}
          </Tarjeta>

          {error ? (
            <View style={styles.banner}>
              <Aviso tipo="error" texto={error} />
            </View>
          ) : null}

          <View style={styles.filtros}>
            {FILTROS.map((opcion) => {
              const activo = filtro === opcion.id;
              return (
                <Pressable
                  key={opcion.id}
                  onPress={() => setFiltro(opcion.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                  accessibilityLabel={`Filtrar: ${opcion.nombre}`}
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
              <EstadoVacio
                icono="receipt-outline"
                titulo="No hay gastos aquí"
                texto="Prueba con otro filtro o anota un gasto nuevo."
              />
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
  titulos: {
    flex: 1,
    gap: 2,
  },
  titulo: {
    color: colors.text,
    fontSize: fontSize.title,
    lineHeight: lineHeight.title,
    fontWeight: fontWeight.bold,
  },
  subtitulo: {
    color: colors.textMuted,
    fontSize: 13,
  },
  resumen: {
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
    gap: 2,
  },
  resumenLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: fontWeight.bold,
    textTransform: 'uppercase',
  },
  resumenMonto: {
    color: colors.text,
    fontSize: 28,
    fontWeight: fontWeight.bold,
  },
  resumenDetalle: {
    color: colors.textMuted,
    fontSize: 13,
  },
  botonDia: {
    marginTop: spacing.md,
  },
  banner: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  accionVolver: {
    marginHorizontal: spacing.xl,
    marginBottom: spacing.xl,
  },
  filtros: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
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
    fontWeight: fontWeight.medium,
  },
  chipTextoActivo: {
    color: colors.onPrimary,
  },
  lista: {
    padding: spacing.lg,
    gap: spacing.sm,
    flexGrow: 1,
  },
});
