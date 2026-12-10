import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { PASOS_ONBOARDING, TOTAL_PASOS } from '@/domain/onboarding';
import { exito, toque } from '@/lib/haptica';
import {
  debeMostrarOnboarding,
  marcarOnboardingVisto,
} from '@/services/onboarding';
import {
  colors,
  fontSize,
  fontWeight,
  lineHeight,
  radius,
  spacing,
  touchTarget,
} from '@/theme/tokens';

import { Boton } from './ui/boton';

/**
 * Bienvenida de tres pasos. Se muestra una sola vez, después del primer login
 * y debajo del bloqueo de suscripción: si la cuenta está vencida, primero se
 * resuelve eso.
 */
export function Onboarding() {
  const { sesion } = useAuth();
  const [visible, setVisible] = useState(false);
  const [paso, setPaso] = useState(0);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!sesion) return undefined;

    let activo = true;
    debeMostrarOnboarding()
      .then((mostrar) => {
        if (activo) setVisible(mostrar);
      })
      .catch(() => {
        // Si no se puede leer, no se bloquea la app.
      });

    return () => {
      activo = false;
    };
  }, [sesion]);

  if (!sesion || !visible) return null;

  const actual = PASOS_ONBOARDING[paso];
  const esUltimo = paso === TOTAL_PASOS - 1;

  const terminar = async () => {
    setGuardando(true);
    try {
      await marcarOnboardingVisto();
    } catch {
      // Se cierra igual: es una bienvenida, no un candado.
    } finally {
      setVisible(false);
      setGuardando(false);
    }
    exito();
  };

  const siguiente = () => {
    if (esUltimo) {
      void terminar();
      return;
    }
    toque();
    setPaso((anterior) => anterior + 1);
  };

  return (
    <View style={styles.overlay}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.superior}>
          <Pressable
            onPress={() => {
              void terminar();
            }}
            accessibilityRole="button"
            accessibilityLabel="Saltar la bienvenida"
            style={styles.saltar}>
            <Text style={styles.saltarTexto}>Saltar</Text>
          </Pressable>
        </View>

        <View
          accessible
          accessibilityLabel={`Paso ${paso + 1} de ${TOTAL_PASOS}. ${actual.titulo}. ${actual.texto}`}
          style={styles.contenido}>
          <View style={styles.icono}>
            <Ionicons name={actual.icono} size={44} color={colors.onPrimary} />
          </View>

          <Text style={styles.titulo}>{actual.titulo}</Text>
          <Text style={styles.texto}>{actual.texto}</Text>
        </View>

        <View style={styles.pie}>
          <View
            style={styles.puntos}
            accessibilityRole="text"
            accessibilityLabel={`Paso ${paso + 1} de ${TOTAL_PASOS}`}>
            {PASOS_ONBOARDING.map((item, indice) => (
              <View
                key={item.titulo}
                style={[styles.punto, indice === paso && styles.puntoActivo]}
              />
            ))}
          </View>

          <Boton
            titulo={esUltimo ? 'Empezar' : 'Siguiente'}
            icono={esUltimo ? 'checkmark' : 'arrow-forward'}
            cargando={guardando}
            deshabilitado={guardando}
            onPress={siguiente}
          />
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
    zIndex: 150,
    elevation: 150,
  },
  safe: {
    flex: 1,
    paddingHorizontal: spacing.xl,
  },
  superior: {
    alignItems: 'flex-end',
    paddingTop: spacing.sm,
  },
  saltar: {
    minHeight: touchTarget,
    minWidth: touchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  saltarTexto: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  contenido: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.md,
  },
  icono: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  titulo: {
    color: colors.text,
    fontSize: fontSize.title,
    lineHeight: lineHeight.title,
    fontWeight: fontWeight.black,
  },
  texto: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
  },
  pie: {
    gap: spacing.lg,
    paddingBottom: spacing.xl,
  },
  puntos: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  punto: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
  },
  puntoActivo: {
    width: 24,
    backgroundColor: colors.primary,
  },
});
