import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fechaLocalHoy, formatearFechaLarga } from '@/domain/fechas';
import type {
  GrupoInforme,
  Informe,
} from '@/domain/informes/informe';
import type { TipoPeriodo } from '@/domain/informes/periodo';
import { formatearMonto } from '@/domain/money';
import { generarInforme } from '@/services/informes';
import { compartirPdf, generarPdfInforme } from '@/services/pdf';
import {
  compartirExcel,
  generarExcelInforme,
} from '@/services/excel';
import { colors, fontSize, radius, spacing, touchTarget } from '@/theme/tokens';

const OPCIONES: { id: TipoPeriodo; nombre: string }[] = [
  { id: 'diario', nombre: 'Diario' },
  { id: 'semanal', nombre: 'Semanal' },
  { id: 'mensual', nombre: 'Mensual' },
  { id: 'anual', nombre: 'Anual' },
  { id: 'personalizado', nombre: 'Personalizado' },
];

function inicioDeMes(): string {
  return `${fechaLocalHoy().slice(0, 7)}-01`;
}

function porcentaje(total: number, parte: number): number {
  return total === 0 ? 0 : Math.round((parte / total) * 100);
}

function mensajeDeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function Grupo({
  grupo,
  total,
  conPorcentaje,
}: {
  grupo: GrupoInforme;
  total: number;
  conPorcentaje: boolean;
}) {
  return (
    <View style={styles.grupo}>
      <View style={styles.grupoIzquierda}>
        <Text style={styles.grupoNombre} numberOfLines={1}>
          {grupo.nombre}
        </Text>
        <Text style={styles.grupoCantidad}>
          {grupo.cantidad} {grupo.cantidad === 1 ? 'gasto' : 'gastos'}
        </Text>
      </View>
      <View style={styles.grupoDerecha}>
        <Text style={styles.grupoMonto}>{formatearMonto(grupo.totalMenor)}</Text>
        {conPorcentaje ? (
          <Text style={styles.grupoPorcentaje}>
            {porcentaje(total, grupo.totalMenor)}%
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function VistaPrevia({
  informe,
  generando,
  onCompartir,
  onExportarExcel,
}: {
  informe: Informe;
  generando: boolean;
  onCompartir: () => void;
  onExportarExcel: () => void;
}) {
  const problemas: string[] = [];
  if (informe.calidad.sinMonto > 0) {
    problemas.push(`${informe.calidad.sinMonto} sin monto`);
  }
  if (informe.calidad.sinCategoria > 0) {
    problemas.push(`${informe.calidad.sinCategoria} sin categoría`);
  }
  if (informe.calidad.sinRevisar > 0) {
    problemas.push(`${informe.calidad.sinRevisar} sin revisar`);
  }

  return (
    <View style={styles.tarjeta}>
      <Text style={styles.periodo}>
        {informe.desde === informe.hasta
          ? formatearFechaLarga(informe.desde)
          : `${formatearFechaLarga(informe.desde)} al ${formatearFechaLarga(informe.hasta)}`}
      </Text>
      <Text style={styles.total}>{formatearMonto(informe.totalMenor)}</Text>
      <Text style={styles.detalle}>
        {informe.cantidadGastos}{' '}
        {informe.cantidadGastos === 1 ? 'gasto' : 'gastos'} ·{' '}
        {informe.cantidadAnulados} anulados
      </Text>

      {problemas.length > 0 ? (
        <View style={styles.alerta}>
          <Ionicons name="alert-circle-outline" size={16} color="#92400E" />
          <Text style={styles.alertaTexto}>Revisar: {problemas.join(' · ')}</Text>
        </View>
      ) : (
        <View style={styles.ok}>
          <Ionicons name="checkmark-circle" size={16} color={colors.success} />
          <Text style={styles.okTexto}>Datos completos.</Text>
        </View>
      )}

      <Text style={styles.seccion}>Por categoría</Text>
      {informe.porCategoria.length === 0 ? (
        <Text style={styles.vacio}>Sin gastos en el período.</Text>
      ) : (
        informe.porCategoria.map((grupo) => (
          <Grupo
            key={grupo.clave}
            grupo={grupo}
            total={informe.totalMenor}
            conPorcentaje
          />
        ))
      )}

      {informe.porEquipo.length > 0 ? (
        <>
          <Text style={styles.seccion}>Por equipo</Text>
          {informe.porEquipo.map((grupo) => (
            <Grupo
              key={grupo.clave}
              grupo={grupo}
              total={informe.totalMenor}
              conPorcentaje={false}
            />
          ))}
        </>
      ) : null}

      <Pressable
        onPress={onCompartir}
        disabled={generando}
        accessibilityRole="button"
        style={[styles.botonCompartir, generando && styles.inactivo]}>
        {generando ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <>
            <Ionicons name="share-outline" size={18} color={colors.onPrimary} />
            <Text style={styles.botonCompartirTexto}>Compartir PDF</Text>
          </>
        )}
      </Pressable>

      <Pressable
        onPress={onExportarExcel}
        disabled={generando}
        accessibilityRole="button"
        style={[styles.botonSecundario, generando && styles.inactivo]}>
        <Ionicons name="grid-outline" size={18} color={colors.primary} />
        <Text style={styles.botonSecundarioTexto}>Compartir Excel</Text>
      </Pressable>

      <Text style={styles.nota}>
        El PDF y el Excel se generan en el teléfono, sin internet, y se
        comparten con las aplicaciones que tengas instaladas.
      </Text>
    </View>
  );
}

export default function InformesScreen() {
  const [tipo, setTipo] = useState<TipoPeriodo>('mensual');
  const [referencia, setReferencia] = useState(fechaLocalHoy());
  const [desde, setDesde] = useState(inicioDeMes());
  const [hasta, setHasta] = useState(fechaLocalHoy());
  const [informe, setInforme] = useState<Informe | null>(null);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cambiarTipo = (nuevo: TipoPeriodo) => {
    setTipo(nuevo);
    setInforme(null);
    setError(null);
  };

  const generar = async () => {
    setGenerando(true);
    setError(null);

    try {
      const resultado = await generarInforme({
        tipo,
        referencia,
        personalizado:
          tipo === 'personalizado' ? { desde, hasta } : undefined,
      });
      setInforme(resultado);
    } catch {
      setInforme(null);
      setError('No se pudo generar el informe. Revisá las fechas.');
    } finally {
      setGenerando(false);
    }
  };

  const compartir = async () => {
    if (!informe) return;
    setGenerando(true);
    setError(null);

    let uri: string;
    try {
      uri = await generarPdfInforme(informe);
      console.log('PDF generado:', uri);
    } catch (error) {
      console.error('Error generando PDF:', error);
      setError(`No se pudo generar el PDF: ${mensajeDeError(error)}`);
      Alert.alert('No se pudo generar el PDF', mensajeDeError(error));
      setGenerando(false);
      return;
    }

    try {
      await compartirPdf(
        uri,
        `Informe GestCampo ${informe.desde} ${informe.hasta}`,
      );
    } catch (error) {
      console.error('Error compartiendo PDF:', error);
      setError(
        `El PDF se generó, pero no se pudo compartir: ${mensajeDeError(error)}`,
      );
      Alert.alert('No se pudo compartir el PDF', mensajeDeError(error));
    } finally {
      setGenerando(false);
    }
  };

  const exportarExcel = async () => {
    if (!informe) return;
    setGenerando(true);
    setError(null);

    let uri: string;
    try {
      uri = await generarExcelInforme(informe);
      console.log('Excel generado:', uri);
    } catch (error) {
      console.error('Error generando Excel:', error);
      setError(`No se pudo generar el Excel: ${mensajeDeError(error)}`);
      Alert.alert('No se pudo generar el Excel', mensajeDeError(error));
      setGenerando(false);
      return;
    }

    try {
      await compartirExcel(
        uri,
        `Informe GestCampo ${informe.desde} ${informe.hasta}`,
      );
    } catch (error) {
      console.error('Error compartiendo Excel:', error);
      setError(
        `El Excel se generó, pero no se pudo compartir: ${mensajeDeError(error)}`,
      );
      Alert.alert('No se pudo compartir el Excel', mensajeDeError(error));
    } finally {
      setGenerando(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.titulo}>Informes</Text>
        <Text style={styles.subtitulo}>
          Totales del período, listos para compartir en PDF.
        </Text>

        <Text style={styles.seccion}>Período</Text>
        <View style={styles.chips}>
          {OPCIONES.map((opcion) => {
            const activa = tipo === opcion.id;
            return (
              <Pressable
                key={opcion.id}
                onPress={() => cambiarTipo(opcion.id)}
                style={[styles.chip, activa && styles.chipActivo]}>
                <Text
                  style={[styles.chipTexto, activa && styles.chipTextoActivo]}>
                  {opcion.nombre}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tipo === 'personalizado' ? (
          <>
            <Text style={styles.label}>Desde</Text>
            <TextInput
              value={desde}
              onChangeText={setDesde}
              placeholder="AAAA-MM-DD"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              style={styles.entrada}
              editable={!generando}
            />
            <Text style={styles.label}>Hasta</Text>
            <TextInput
              value={hasta}
              onChangeText={setHasta}
              placeholder="AAAA-MM-DD"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              style={styles.entrada}
              editable={!generando}
            />
          </>
        ) : (
          <>
            <Text style={styles.label}>Fecha de referencia</Text>
            <TextInput
              value={referencia}
              onChangeText={setReferencia}
              placeholder="AAAA-MM-DD"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              style={styles.entrada}
              editable={!generando}
            />
          </>
        )}

        <Pressable
          onPress={generar}
          disabled={generando}
          accessibilityRole="button"
          style={[styles.botonGenerar, generando && styles.inactivo]}>
          {generando ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.botonGenerarTexto}>Generar informe</Text>
          )}
        </Pressable>

        {error ? (
          <View style={styles.error}>
            <Text style={styles.errorTexto}>{error}</Text>
          </View>
        ) : null}

        {informe ? (
          <VistaPrevia
            informe={informe}
            generando={generando}
            onCompartir={compartir}
            onExportarExcel={exportarExcel}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contenido: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  titulo: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '700',
  },
  subtitulo: {
    color: colors.textMuted,
    fontSize: 13,
    marginBottom: spacing.sm,
  },
  seccion: {
    marginTop: spacing.lg,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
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
  label: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  entrada: {
    minHeight: touchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontSize: fontSize.body,
  },
  botonGenerar: {
    marginTop: spacing.md,
    minHeight: touchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonGenerarTexto: {
    color: colors.onPrimary,
    fontSize: fontSize.body,
    fontWeight: '700',
  },
  inactivo: {
    opacity: 0.5,
  },
  error: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: '#FDE8E8',
  },
  errorTexto: {
    color: colors.danger,
    fontSize: 13,
  },
  tarjeta: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  periodo: {
    color: colors.textMuted,
    fontSize: 12,
  },
  total: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '700',
  },
  detalle: {
    color: colors.textMuted,
    fontSize: 13,
  },
  alerta: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: '#FEF3C7',
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  alertaTexto: {
    flex: 1,
    color: '#92400E',
    fontSize: 12,
  },
  ok: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  okTexto: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '600',
  },
  grupo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  grupoIzquierda: {
    flex: 1,
    gap: 1,
  },
  grupoNombre: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  grupoCantidad: {
    color: colors.textMuted,
    fontSize: 11,
  },
  grupoDerecha: {
    alignItems: 'flex-end',
    gap: 1,
  },
  grupoMonto: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  grupoPorcentaje: {
    color: colors.textMuted,
    fontSize: 11,
  },
  vacio: {
    color: colors.textMuted,
    fontSize: 13,
    paddingVertical: spacing.sm,
  },
  botonCompartir: {
    marginTop: spacing.lg,
    minHeight: touchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  botonCompartirTexto: {
    color: colors.onPrimary,
    fontSize: fontSize.body,
    fontWeight: '700',
  },
  botonSecundario: {
    marginTop: spacing.sm,
    minHeight: touchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  botonSecundarioTexto: {
    color: colors.primary,
    fontSize: fontSize.body,
    fontWeight: '700',
  },
  nota: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
});
