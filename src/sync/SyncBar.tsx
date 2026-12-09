import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';

import { useSync } from './SyncProvider';

function horaDe(iso: string | null): string | null {
  if (!iso) return null;
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return null;

  return `${String(fecha.getHours()).padStart(2, '0')}:${String(
    fecha.getMinutes(),
  ).padStart(2, '0')}`;
}

export function SyncBar() {
  const { pendientes, ultima, inicialHecha, sincronizando, sincronizar } =
    useSync();

  const ejecutar = async () => {
    const resultado = await sincronizar();
    if (!resultado.ok && resultado.error) {
      Alert.alert('No se pudo sincronizar', resultado.error);
    }
  };

  const hayPendientes = pendientes > 0;
  const mostrarAlerta = hayPendientes || !inicialHecha;
  const hora = horaDe(ultima);

  const texto = hayPendientes
    ? `${pendientes} ${pendientes === 1 ? 'cambio' : 'cambios'} sin subir`
    : !inicialHecha
      ? 'Falta la primera sincronización'
      : 'Todo al día';

  return (
    <View style={styles.barra}>
      <View style={styles.estado}>
        <Ionicons
          name={mostrarAlerta ? 'cloud-upload-outline' : 'cloud-done-outline'}
          size={16}
          color={mostrarAlerta ? colors.warning : colors.success}
        />
        <View>
          <Text style={[styles.texto, mostrarAlerta && styles.textoPendiente]}>
            {texto}
          </Text>
          {!mostrarAlerta && hora ? (
            <Text style={styles.hora}>Última: {hora}</Text>
          ) : null}
        </View>
      </View>

      <Pressable
        onPress={ejecutar}
        disabled={sincronizando}
        accessibilityRole="button"
        accessibilityLabel="Sincronizar"
        style={[styles.boton, sincronizando && styles.botonInactivo]}>
        {sincronizando ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Ionicons name="sync" size={16} color={colors.primary} />
        )}
        <Text style={styles.botonTexto}>Sincronizar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  estado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  texto: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '700',
  },
  textoPendiente: {
    color: colors.warning,
  },
  hora: {
    color: colors.textMuted,
    fontSize: 10,
  },
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  botonInactivo: {
    opacity: 0.6,
  },
  botonTexto: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
});
