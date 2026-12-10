import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { Onboarding } from '@/components/onboarding';
import { DeviceOverlay } from '@/device/DeviceOverlay';
import { DeviceProvider } from '@/device/DeviceProvider';
import { SuscripcionOverlay } from '@/suscripcion/SuscripcionOverlay';
import { SuscripcionProvider } from '@/suscripcion/SuscripcionProvider';
import { SyncProvider } from '@/sync/SyncProvider';
import { colors, fontSize } from '@/theme/tokens';

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootLayoutContent />
    </AuthProvider>
  );
}

function RootLayoutContent() {
  const { sesion, cargando } = useAuth();
  const segmentos = useSegments();
  const router = useRouter();
  const enLogin = segmentos[0] === 'login';

  useEffect(() => {
    if (cargando) return;

    if (!sesion && !enLogin) {
      router.replace('/login');
    } else if (sesion && enLogin) {
      router.replace('/');
    }
  }, [sesion, cargando, enLogin, router]);

  if (cargando) {
    return (
      <View style={styles.splash}>
        <StatusBar style="dark" />
        <Text style={styles.marca}>GestCampo</Text>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const navegador = (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="dia/[fecha]" />
      <Stack.Screen name="login" />
    </Stack>
  );

  const claveSesion = sesion?.user.id ?? 'anonimo';

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <DeviceProvider key={claveSesion}>
        <SyncProvider key={claveSesion}>
          <SuscripcionProvider key={claveSesion}>
            <View style={styles.flex}>
              {navegador}
              <DeviceOverlay />
              <SuscripcionOverlay />
              <Onboarding />
            </View>
          </SuscripcionProvider>
        </SyncProvider>
      </DeviceProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    backgroundColor: colors.background,
  },
  marca: {
    color: colors.primary,
    fontSize: fontSize.display,
    fontWeight: '800',
  },
});
