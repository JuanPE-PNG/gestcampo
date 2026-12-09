import Ionicons from '@expo/vector-icons/Ionicons';
import { Alert, ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { formatearFechaLarga } from '@/domain/fechas';
import { colors, fontSize, radius, spacing, touchTarget } from '@/theme/tokens';

import { useSuscripcion } from './SuscripcionProvider';

function tituloDe(estado: string): string {
  if (estado === 'cancelada') return 'Suscripción cancelada';
  if (estado === 'sin_suscripcion') return 'Suscripción no activa';
  return 'Suscripción vencida';
}

export function SuscripcionOverlay() {
  const { sesion, cerrarSesion } = useAuth();
  const { evaluacion, verificando, verificar } = useSuscripcion();

  if (!sesion || !evaluacion.bloqueada) return null;

  const salir = () => {
    void cerrarSesion().catch(() => {
      Alert.alert('No se pudo cerrar sesión', 'Intentá de nuevo.');
    });
  };

  return (
    <View style={styles.overlay}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.contenido}>
          <View style={styles.icono}>
            <Ionicons name="lock-closed" size={36} color={colors.onPrimary} />
          </View>

          <Text style={styles.titulo}>{tituloDe(evaluacion.estado)}</Text>

          {evaluacion.vence ? (
            <Text style={styles.texto}>
              El plan venció el {formatearFechaLarga(evaluacion.vence)}. Tus
              datos siguen guardados y no se borran: al renovar, todo vuelve.
              Contactá al administrador para renovar.
            </Text>
          ) : (
            <Text style={styles.texto}>
              Esta cuenta no tiene una suscripción activa. Contactá al
              administrador para activarla. Tus datos siguen guardados.
            </Text>
          )}

          <Pressable
            onPress={() => {
              void verificar();
            }}
            disabled={verificando}
            accessibilityRole="button"
            style={styles.botonPrimario}>
            {verificando ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={styles.botonPrimarioTexto}>Verificar de nuevo</Text>
            )}
          </Pressable>

          <Pressable
            onPress={salir}
            accessibilityRole="button"
            style={styles.botonSecundario}>
            <Text style={styles.botonSecundarioTexto}>Cerrar sesión</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background,
    zIndex: 200,
    elevation: 200,
  },
  safe: {
    flex: 1,
  },
  contenido: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  icono: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  titulo: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '800',
  },
  texto: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  botonPrimario: {
    minHeight: touchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonPrimarioTexto: {
    color: colors.onPrimary,
    fontSize: fontSize.body,
    fontWeight: '700',
  },
  botonSecundario: {
    minHeight: touchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonSecundarioTexto: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
});
