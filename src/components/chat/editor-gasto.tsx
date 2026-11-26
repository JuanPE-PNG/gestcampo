import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { CambiosGasto } from '@/data/gastos-repositorio';
import { parsearMonto } from '@/domain/money';
import type { Categoria, Gasto, HistorialGasto } from '@/domain/types';
import { colors, fontSize, radius, spacing, touchTarget } from '@/theme/tokens';

type Props = {
  gasto: Gasto;
  categorias: Categoria[];
  historial: HistorialGasto[];
  guardando: boolean;
  onCerrar: () => void;
  onGuardar: (cambios: CambiosGasto, motivo: string) => Promise<void>;
  onAnular: (motivo: string) => Promise<void>;
};

const NOMBRES_CAMPO: Record<string, string> = {
  monto_menor: 'Monto',
  concepto: 'Concepto',
  categoria_id: 'Categoría',
  etiqueta: 'Etiqueta',
  fecha: 'Fecha',
  equipo: 'Equipo',
  cantidad: 'Cantidad',
  unidad: 'Unidad',
  nota: 'Nota',
  estado_ciclo: 'Estado',
};

function montoATexto(montoMenor: number | null): string {
  if (montoMenor === null) return '';
  const pesos = montoMenor / 100;
  return Number.isInteger(pesos)
    ? String(pesos)
    : pesos.toFixed(2).replace('.', ',');
}

function fechaValida(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [anio, mes, dia] = texto.split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia);
  return (
    fecha.getFullYear() === anio &&
    fecha.getMonth() === mes - 1 &&
    fecha.getDate() === dia
  );
}

function horaDe(iso: string): string {
  const fecha = new Date(iso);
  return `${String(fecha.getHours()).padStart(2, '0')}:${String(
    fecha.getMinutes(),
  ).padStart(2, '0')}`;
}

export function EditorGasto({
  gasto,
  categorias,
  historial,
  guardando,
  onCerrar,
  onGuardar,
  onAnular,
}: Props) {
  const [montoTexto, setMontoTexto] = useState(montoATexto(gasto.montoMenor));
  const [concepto, setConcepto] = useState(gasto.concepto);
  const [categoriaId, setCategoriaId] = useState(gasto.categoriaId ?? '');
  const [etiqueta, setEtiqueta] = useState(gasto.etiqueta ?? '');
  const [fecha, setFecha] = useState(gasto.fecha);
  const [motivo, setMotivo] = useState('edición manual');
  const [error, setError] = useState<string | null>(null);

  const anulado = gasto.estadoCiclo === 'anulado';

  const guardar = async () => {
    setError(null);

    const montoLimpio = montoTexto.trim();
    const montoMenor = montoLimpio === '' ? null : parsearMonto(montoLimpio);

    if (montoLimpio !== '' && (montoMenor === null || montoMenor < 0)) {
      setError('Monto inválido. Escribí solo números, por ejemplo 45.000.');
      return;
    }

    if (!concepto.trim()) {
      setError('El concepto no puede estar vacío.');
      return;
    }

    if (!fechaValida(fecha)) {
      setError('Fecha inválida. Usá el formato AAAA-MM-DD.');
      return;
    }

    if (!categoriaId) {
      setError('Elegí una categoría.');
      return;
    }

    try {
      await onGuardar(
        {
          montoMenor,
          concepto: concepto.trim(),
          categoriaId,
          etiqueta: categoriaId === 'otros' ? etiqueta.trim() || null : null,
          fecha,
        },
        motivo.trim() || 'edición manual',
      );
    } catch {
      setError('No se pudo guardar el cambio. Intentá de nuevo.');
    }
  };

  const confirmarAnulacion = () => {
    Alert.alert(
      'Anular gasto',
      'Dejará de contar en los totales, pero no se borra y queda en el historial.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Anular',
          style: 'destructive',
          onPress: () => {
            onAnular(motivo.trim() || 'anulación manual').catch(() => {
              setError('No se pudo anular el gasto. Intentá de nuevo.');
            });
          },
        },
      ],
    );
  };

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onCerrar}>
      <KeyboardAvoidingView style={styles.fondo} behavior="padding">
        <Pressable style={styles.velo} onPress={onCerrar} />

        <View style={styles.hoja}>
          <View style={styles.encabezado}>
            <Text style={styles.titulo}>Editar gasto</Text>
            <Pressable
              onPress={onCerrar}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              style={styles.cerrar}>
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.contenido}
            keyboardShouldPersistTaps="handled">
            {anulado ? (
              <View style={styles.avisoAnulado}>
                <Text style={styles.avisoAnuladoTexto}>
                  Este gasto está anulado.
                </Text>
              </View>
            ) : null}

            <Text style={styles.label}>Monto</Text>
            <TextInput
              value={montoTexto}
              onChangeText={setMontoTexto}
              placeholder="Ej: 45.000"
              placeholderTextColor={colors.textMuted}
              keyboardType="numeric"
              style={styles.entrada}
              editable={!anulado && !guardando}
            />

            <Text style={styles.label}>Concepto</Text>
            <TextInput
              value={concepto}
              onChangeText={setConcepto}
              placeholder="Ej: aceite para el tractor"
              placeholderTextColor={colors.textMuted}
              style={styles.entrada}
              editable={!anulado && !guardando}
            />

            <Text style={styles.label}>Categoría</Text>
            <View style={styles.chips}>
              {categorias.map((categoria) => {
                const activa = categoriaId === categoria.id;
                return (
                  <Pressable
                    key={categoria.id}
                    onPress={() => setCategoriaId(categoria.id)}
                    disabled={anulado || guardando}
                    style={[styles.chip, activa && styles.chipActiva]}>
                    <Text
                      style={[
                        styles.chipTexto,
                        activa && styles.chipTextoActivo,
                      ]}>
                      {categoria.nombre}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {categoriaId === 'otros' ? (
              <>
                <Text style={styles.label}>Etiqueta de “Otros”</Text>
                <TextInput
                  value={etiqueta}
                  onChangeText={setEtiqueta}
                  placeholder="Ej: arroz"
                  placeholderTextColor={colors.textMuted}
                  style={styles.entrada}
                  editable={!anulado && !guardando}
                />
              </>
            ) : null}

            <Text style={styles.label}>Fecha</Text>
            <TextInput
              value={fecha}
              onChangeText={setFecha}
              placeholder="AAAA-MM-DD"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              style={styles.entrada}
              editable={!anulado && !guardando}
            />

            <Text style={styles.label}>Motivo del cambio</Text>
            <TextInput
              value={motivo}
              onChangeText={setMotivo}
              placeholder="Ej: se escribió mal el monto"
              placeholderTextColor={colors.textMuted}
              style={styles.entrada}
              editable={!anulado && !guardando}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            {historial.length > 0 ? (
              <View style={styles.historial}>
                <Text style={styles.historialTitulo}>Historial</Text>
                {historial.map((cambio) => (
                  <Text key={cambio.id} style={styles.historialItem}>
                    {horaDe(cambio.creadoEn)} ·{' '}
                    {NOMBRES_CAMPO[cambio.campo] ?? cambio.campo}:{' '}
                    {cambio.valorAnterior ?? '—'} → {cambio.valorNuevo ?? '—'}
                    {cambio.motivo ? ` (${cambio.motivo})` : ''}
                  </Text>
                ))}
              </View>
            ) : null}
          </ScrollView>

          {!anulado ? (
            <View style={styles.acciones}>
              <Pressable
                onPress={confirmarAnulacion}
                disabled={guardando}
                accessibilityRole="button"
                style={[styles.boton, styles.botonAnular]}>
                <Text style={styles.botonAnularTexto}>Anular</Text>
              </Pressable>

              <Pressable
                onPress={guardar}
                disabled={guardando}
                accessibilityRole="button"
                style={[styles.boton, styles.botonGuardar]}>
                {guardando ? (
                  <ActivityIndicator color={colors.onPrimary} />
                ) : (
                  <Text style={styles.botonGuardarTexto}>Guardar</Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.acciones}>
              <Pressable
                onPress={onCerrar}
                accessibilityRole="button"
                style={[styles.boton, styles.botonGuardar]}>
                <Text style={styles.botonGuardarTexto}>Cerrar</Text>
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  velo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  hoja: {
    maxHeight: '92%',
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.lg,
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  titulo: {
    color: colors.text,
    fontSize: fontSize.subtitle,
    fontWeight: '700',
  },
  cerrar: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contenido: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.xs,
  },
  avisoAnulado: {
    backgroundColor: '#FDE8E8',
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  avisoAnuladoTexto: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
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
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: fontSize.body,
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
    paddingVertical: spacing.sm,
  },
  chipActiva: {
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
  error: {
    marginTop: spacing.sm,
    color: colors.danger,
    fontSize: 13,
  },
  historial: {
    marginTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.xs,
  },
  historialTitulo: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  historialItem: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  acciones: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  boton: {
    flex: 1,
    minHeight: touchTarget,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonAnular: {
    borderWidth: 1,
    borderColor: colors.danger,
  },
  botonAnularTexto: {
    color: colors.danger,
    fontSize: fontSize.body,
    fontWeight: '700',
  },
  botonGuardar: {
    backgroundColor: colors.primary,
  },
  botonGuardarTexto: {
    color: colors.onPrimary,
    fontSize: fontSize.body,
    fontWeight: '700',
  },
});
