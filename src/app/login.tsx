import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { colors, fontSize, radius, spacing, touchTarget } from '@/theme/tokens';

function traducirError(mensaje: string): string {
  if (/invalid login credentials/i.test(mensaje)) {
    return 'Email o contraseña incorrectos.';
  }
  if (/email not confirmed/i.test(mensaje)) {
    return 'El correo todavía no está confirmado.';
  }
  if (/network|fetch/i.test(mensaje)) {
    return 'Sin conexión. Revisa tu conexión a internet e intenta de nuevo.';
  }
  return mensaje;
}

export default function LoginScreen() {
  const { iniciarSesion } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const entrar = async () => {
    if (!email.trim() || !password) {
      setError('Completa el correo y la contraseña.');
      return;
    }

    setCargando(true);
    setError(null);

    try {
      await iniciarSesion(email, password);
    } catch (e) {
      setError(
        traducirError(
          e instanceof Error ? e.message : 'No se pudo iniciar sesión.',
        ),
      );
    } finally {
      setCargando(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <View style={styles.contenido}>
          <View style={styles.marca}>
            <Ionicons name="leaf" size={30} color={colors.onPrimary} />
          </View>

          <Text style={styles.titulo}>GestCampo</Text>
          <Text style={styles.subtitulo}>
            Ingresa con la cuenta que te entregaron.
          </Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="tu@correo.com"
            placeholderTextColor={colors.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            style={styles.entrada}
            editable={!cargando}
          />

          <Text style={styles.label}>Contraseña</Text>
          <View style={styles.filaPassword}>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Contraseña"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!verPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              style={styles.entradaPassword}
              editable={!cargando}
              onSubmitEditing={entrar}
            />
            <Pressable
              onPress={() => setVerPassword((valor) => !valor)}
              accessibilityRole="button"
              accessibilityLabel={
                verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
              }
              style={styles.ojo}>
              <Ionicons
                name={verPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={colors.textMuted}
              />
            </Pressable>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            onPress={entrar}
            disabled={cargando}
            accessibilityRole="button"
            style={[styles.boton, cargando && styles.botonInactivo]}>
            {cargando ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={styles.botonTexto}>Ingresar</Text>
            )}
          </Pressable>

          <Text style={styles.nota}>
            Las cuentas las crea el administrador. Si no tienes una, pídela antes
            de ingresar.
          </Text>
        </View>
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
  contenido: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  marca: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  titulo: {
    color: colors.text,
    fontSize: fontSize.display,
    fontWeight: '800',
  },
  subtitulo: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    lineHeight: 22,
    marginBottom: spacing.lg,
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
  filaPassword: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  entradaPassword: {
    flex: 1,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontSize: fontSize.body,
  },
  ojo: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {
    marginTop: spacing.sm,
    color: colors.danger,
    fontSize: 13,
  },
  boton: {
    marginTop: spacing.lg,
    minHeight: touchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonInactivo: {
    opacity: 0.5,
  },
  botonTexto: {
    color: colors.onPrimary,
    fontSize: fontSize.body,
    fontWeight: '700',
  },
  nota: {
    marginTop: spacing.lg,
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
});
