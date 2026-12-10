import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  colors,
  fontWeight,
  radius,
  spacing,
} from '@/theme/tokens';

export type TipoAviso = 'error' | 'info' | 'exito' | 'aviso';

type Props = {
  tipo: TipoAviso;
  texto: string;
  accion?: { titulo: string; onPress: () => void };
};

const ESTILOS: Record<
  TipoAviso,
  { fondo: string; color: string; icono: 'alert-circle' | 'information-circle' | 'checkmark-circle' | 'warning' }
> = {
  error: {
    fondo: colors.dangerSurface,
    color: colors.danger,
    icono: 'alert-circle',
  },
  aviso: {
    fondo: colors.warningSurface,
    color: colors.warning,
    icono: 'warning',
  },
  info: {
    fondo: colors.primarySoft,
    color: colors.primary,
    icono: 'information-circle',
  },
  exito: {
    fondo: colors.successSurface,
    color: colors.success,
    icono: 'checkmark-circle',
  },
};

/** Mensaje del sistema. Los errores se anuncian solos al lector de pantalla. */
export function Aviso({ tipo, texto, accion }: Props) {
  const estilo = ESTILOS[tipo];

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.caja, { backgroundColor: estilo.fondo }]}>
      <Ionicons name={estilo.icono} size={18} color={estilo.color} />

      <Text style={[styles.texto, { color: estilo.color }]}>{texto}</Text>

      {accion ? (
        <Pressable
          onPress={accion.onPress}
          accessibilityRole="button"
          accessibilityLabel={accion.titulo}
          style={styles.accion}>
          <Text style={[styles.accionTexto, { color: estilo.color }]}>
            {accion.titulo}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  texto: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: fontWeight.medium,
  },
  accion: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
  },
  accionTexto: {
    fontSize: 13,
    fontWeight: fontWeight.bold,
    textDecorationLine: 'underline',
  },
});
