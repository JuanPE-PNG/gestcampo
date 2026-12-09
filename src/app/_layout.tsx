import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { DeviceOverlay } from '@/device/DeviceOverlay';
import { DeviceProvider } from '@/device/DeviceProvider';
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
      {sesion ? (
        <>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="dia/[fecha]" />
        </>
      ) : null}
      <Stack.Screen name="login" />
    </Stack>
  );

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {sesion ? (
        <DeviceProvider>
          <SyncProvider>
            <View style={styles.flex}>
              {navegador}
              <DeviceOverlay />
            </View>
          </SyncProvider>
        </DeviceProvider>
      ) : (
        navegador
      )}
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
