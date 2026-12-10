import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import {
  colors,
  fontSize,
  fontWeight,
  lineHeight,
  spacing,
} from '@/theme/tokens';

type Icono = ComponentProps<typeof Ionicons>['name'];

type EncabezadoProps = {
  titulo: string;
  subtitulo?: string;
  accion?: ReactNode;
};

/** Título de pantalla con acción opcional a la derecha. */
export function Encabezado({ titulo, subtitulo, accion }: EncabezadoProps) {
  return (
    <View style={styles.encabezado}>
      <View style={styles.titulos}>
        <Text accessibilityRole="header" style={styles.titulo}>
          {titulo}
        </Text>
        {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : null}
      </View>
      {accion}
    </View>
  );
}

/** Pantalla cargando, anunciada al lector de pantalla. */
export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={texto}
      style={styles.centro}>
      <ActivityIndicator color={colors.primary} />
      <Text style={styles.cargandoTexto}>{texto}</Text>
    </View>
  );
}

type VacioProps = {
  icono: Icono;
  titulo: string;
  texto: string;
};

/** Estado vacío de una lista o pantalla. */
export function EstadoVacio({ icono, titulo, texto }: VacioProps) {
  return (
    <View style={styles.centro}>
      <Ionicons name={icono} size={44} color={colors.textMuted} />
      <Text style={styles.vacioTitulo}>{titulo}</Text>
      <Text style={styles.vacioTexto}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titulos: {
    flex: 1,
    gap: spacing.xs,
  },
  titulo: {
    color: colors.text,
    fontSize: fontSize.title,
    lineHeight: lineHeight.title,
    fontWeight: fontWeight.bold,
  },
  subtitulo: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
  },
  cargandoTexto: {
    color: colors.textMuted,
    fontSize: fontSize.body,
  },
  vacioTitulo: {
    color: colors.text,
    fontSize: fontSize.subtitle,
    fontWeight: fontWeight.bold,
    textAlign: 'center',
  },
  vacioTexto: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    textAlign: 'center',
  },
});
