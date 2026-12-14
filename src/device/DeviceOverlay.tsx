import Ionicons from '@expo/vector-icons/Ionicons';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { colors, fontSize, radius, spacing, touchTarget } from '@/theme/tokens';

import { useDevice } from './DeviceProvider';

export function DeviceOverlay() {
  const { estado, nombreOtro, transferir } = useDevice();
  const { sesion, cerrarSesion } = useAuth();

  if (!sesion || estado !== 'otro') return null;

  const salir = () => {
    void cerrarSesion().catch(() => {
      Alert.alert('No se pudo cerrar sesión', 'Intenta de nuevo.');
    });
  };

  const transferirAhora = () => {
    void transferir().catch(() => {
      Alert.alert(
        'No se pudo transferir',
        'Revisa la conexión e intenta de nuevo.',
      );
    });
  };

  return (
    <View style={styles.overlay}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.contenido}>
          <View style={styles.icono}>
            <Ionicons
              name="phone-portrait-outline"
              size={40}
              color={colors.onPrimary}
            />
          </View>

          <Text style={styles.titulo}>Cuenta activa en otro teléfono</Text>
          <Text style={styles.texto}>
            {nombreOtro
              ? `La cuenta está activa en ${nombreOtro}.`
              : 'La cuenta está activa en otro teléfono.'}{' '}
            Si quieres usar este, transfiérela. El otro teléfono dejará de estar
            activo.
          </Text>

          <Pressable
            onPress={transferirAhora}
            accessibilityRole="button"
            style={styles.botonPrimario}>
            <Text style={styles.botonPrimarioTexto}>
              Transferir a este teléfono
            </Text>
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
    zIndex: 100,
    elevation: 100,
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
    backgroundColor: colors.primary,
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
