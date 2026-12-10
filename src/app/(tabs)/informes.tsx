import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Aviso } from '@/components/ui/aviso';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Encabezado } from '@/components/ui/estado';
import { Tarjeta } from '@/components/ui/tarjeta';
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
import {
  colors,
  fontWeight,
  lineHeight,
  radius,
  spacing,
} from '@/theme/tokens';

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
  const parte = porcentaje(total, grupo.totalMenor);

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${grupo.nombre}: ${formatearMonto(grupo.totalMenor)}, ${
        grupo.cantidad
      } ${grupo.cantidad === 1 ? 'gasto' : 'gastos'}${
        conPorcentaje ? `, ${parte}% del total` : ''
      }`}
      style={styles.grupo}>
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
          <Text style={styles.grupoPorcentaje}>{parte}%</Text>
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
    problemas.push(`${informe.calidad.sinCategoria} sin categorÃ­a`);
  }
  if (informe.calidad.sinRevisar > 0) {
    problemas.push(`${informe.calidad.sinRevisar} sin revisar`);
  }

  return (
    <Tarjeta estilo={styles.tarjetaInforme}>
      <Text style={styles.periodo}>
        {informe.desde === informe.hasta
          ? formatearFechaLarga(informe.desde)
          : `${formatearFechaLarga(informe.desde)} al ${formatearFechaLarga(informe.hasta)}`}
      </Text>
      <Text
        accessible
        accessibilityLabel={`Total del perÃ­odo: ${formatearMonto(informe.totalMenor)}`}
        style={styles.total}>
        {formatearMonto(informe.totalMenor)}
      </Text>
      <Text style={styles.detalle}>
        {informe.cantidadGastos}{' '}
        {informe.cantidadGastos === 1 ? 'gasto' : 'gastos'} Â·{' '}
        {informe.cantidadAnulados} anulados
      </Text>

      {problemas.length > 0 ? (
        <View style={styles.avisoCalidad}>
          <Aviso
            tipo="aviso"
            texto={`Revisar: ${problemas.join(' Â· ')}`}
          />
        </View>
      ) : (
        <View style={styles.avisoCalidad}>
          <Aviso tipo="exito" texto="Datos completos." />
        </View>
      )}

      <Text style={styles.seccion}>Por categorÃ­a</Text>
      {informe.porCategoria.length === 0 ? (
        <Text style={styles.vacio}>Sin gastos en el perÃ­odo.</Text>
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

      <Boton
        titulo="Compartir PDF"
        icono="share-outline"
        cargando={generando}
        deshabilitado={generando}
        onPress={onCompartir}
        estilo={styles.botonCompartir}
      />

      <Boton
        titulo="Compartir Excel"
        icono="grid-outline"
        variante="secundario"
        deshabilitado={generando}
        onPress={onExportarExcel}
        estilo={styles.botonExcel}
      />

      <Text style={styles.nota}>
        El PDF y el Excel se generan en el telÃ©fono, sin internet, y se
        comparten con las aplicaciones que tengas instaladas.
      </Text>
    </Tarjeta>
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
      setError('No se pudo generar el informe. RevisÃ¡ las fechas.');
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
        `El PDF se generÃ³, pero no se pudo compartir: ${mensajeDeError(error)}`,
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
        `El Excel se generÃ³, pero no se pudo compartir: ${mensajeDeError(error)}`,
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
        <Encabezado
          titulo="Informes"
          subtitulo="Totales del perÃ­odo, listos para compartir en PDF."
        />

        <Text style={styles.seccion}>PerÃ­odo</Text>
        <View style={styles.chips}>
          {OPCIONES.map((opcion) => {
            const activa = tipo === opcion.id;
            return (
              <Pressable
                key={opcion.id}
                onPress={() => cambiarTipo(opcion.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: activa }}
                accessibilityLabel={`PerÃ­odo ${opcion.nombre}`}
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
          <View style={styles.fechas}>
            <Campo
              etiqueta="Desde"
              value={desde}
              onChangeText={setDesde}
              placeholder="AAAA-MM-DD"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={10}
              editable={!generando}
            />
            <Campo
              etiqueta="Hasta"
              value={hasta}
              onChangeText={setHasta}
              placeholder="AAAA-MM-DD"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={10}
              editable={!generando}
            />
          </View>
        ) : (
          <Campo
            etiqueta="Fecha de referencia"
            value={referencia}
            onChangeText={setReferencia}
            placeholder="AAAA-MM-DD"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={10}
            editable={!generando}
          />
        )}

        <Boton
          titulo="Generar informe"
          cargando={generando}
          deshabilitado={generando}
          onPress={generar}
          estilo={styles.botonGenerar}
        />

        {error ? (
          <View style={styles.avisoError}>
            <Aviso tipo="error" texto={error} />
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
  seccion: {
    marginTop: spacing.lg,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: fontWeight.bold,
    textTransform: 'uppercase',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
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
  fechas: {
    gap: spacing.sm,
  },
  botonGenerar: {
    marginTop: spacing.md,
  },
  avisoError: {
    marginTop: spacing.sm,
  },
  tarjetaInforme: {
    marginTop: spacing.lg,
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
    lineHeight: lineHeight.display,
    fontWeight: fontWeight.bold,
  },
  detalle: {
    color: colors.textMuted,
    fontSize: 13,
  },
  avisoCalidad: {
    marginTop: spacing.sm,
  },
  vacio: {
    color: colors.textMuted,
    fontSize: 13,
    paddingVertical: spacing.sm,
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
    fontWeight: fontWeight.medium,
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
    fontWeight: fontWeight.bold,
  },
  grupoPorcentaje: {
    color: colors.textMuted,
    fontSize: 11,
  },
  botonCompartir: {
    marginTop: spacing.lg,
  },
  botonExcel: {
    marginTop: spacing.sm,
  },
  nota: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
});
