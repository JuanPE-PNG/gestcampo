import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatearDia } from '@/domain/fechas';
import { formatearMonto } from '@/domain/money';
import type { DiaResumen } from '@/domain/types';
import { cargarDias } from '@/services/dias';
import { colors, fontSize, radius, spacing } from '@/theme/tokens';

type Tono = 'warning' | 'danger' | 'muted';

const COLORES_BADGE: Record<Tono, { fondo: string; texto: string }> = {
  warning: { fondo: '#FEF3C7', texto: '#92400E' },
  danger: { fondo: '#FDE8E8', texto: '#B91C1C' },
  muted: { fondo: '#EEF1F4', texto: '#5B6670' },
};

function Badge({ texto, tono }: { texto: string; tono: Tono }) {
  const colores = COLORES_BADGE[tono];
  return (
    <View style={[styles.badge, { backgroundColor: colores.fondo }]}>
      <Text style={[styles.badgeTexto, { color: colores.texto }]}>{texto}</Text>
    </View>
  );
}

function FilaDia({ dia, onPress }: { dia: DiaResumen; onPress: () => void }) {
  const hayBadges =
    dia.cantidadSinRevisar > 0 ||
    dia.cantidadSinMonto > 0 ||
    dia.cantidadAnulados > 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Abrir ${formatearDia(dia.fecha)}`}
      style={styles.tarjeta}>
      <View style={styles.filaSuperior}>
        <View style={styles.izquierda}>
          <Text style={styles.fecha}>{formatearDia(dia.fecha)}</Text>
          <Text style={styles.cantidad}>
            {dia.cantidadGastos}{' '}
            {dia.cantidadGastos === 1 ? 'gasto' : 'gastos'}
          </Text>
        </View>
        <Text style={styles.total}>{formatearMonto(dia.totalMenor)}</Text>
      </View>

      {hayBadges ? (
        <View style={styles.badges}>
          {dia.cantidadSinRevisar > 0 ? (
            <Badge
              texto={`${dia.cantidadSinRevisar} sin revisar`}
              tono="warning"
            />
          ) : null}
          {dia.cantidadSinMonto > 0 ? (
            <Badge texto={`${dia.cantidadSinMonto} sin monto`} tono="danger" />
          ) : null}
          {dia.cantidadAnulados > 0 ? (
            <Badge texto={`${dia.cantidadAnulados} anulados`} tono="muted" />
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

export default function DiasScreen() {
  const [dias, setDias] = useState<DiaResumen[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let activo = true;

      (async () => {
        try {
          const resumenes = await cargarDias();
          if (!activo) return;
          setDias(resumenes);
          setError(null);
        } catch {
          if (activo) setError('No se pudieron cargar los días.');
        } finally {
          if (activo) setCargando(false);
        }
      })();

      return () => {
        activo = false;
      };
    }, []),
  );

  const abrirDia = (fecha: string) => {
    router.push({ pathname: '/dia/[fecha]', params: { fecha } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.encabezado}>
        <Text style={styles.titulo}>Días</Text>
        <Text style={styles.subtitulo}>
          Cada fecha con lo que se gastó.
        </Text>
      </View>

      {error ? (
        <View style={styles.error}>
          <Text style={styles.errorTexto}>{error}</Text>
        </View>
      ) : null}

      {cargando ? (
        <View style={styles.centro}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : dias.length === 0 ? (
        <View style={styles.centro}>
          <Ionicons name="calendar-outline" size={44} color={colors.textMuted} />
          <Text style={styles.vacioTitulo}>Todavía no hay días</Text>
          <Text style={styles.vacioTexto}>
            Anotá un gasto en el chat y aparecerá acá con su total.
          </Text>
        </View>
      ) : (
        <FlatList
          data={dias}
          keyExtractor={(dia) => dia.fecha}
          renderItem={({ item }) => (
            <FilaDia dia={item} onPress={() => abrirDia(item.fecha)} />
          )}
          contentContainerStyle={styles.lista}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  encabezado: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: 2,
  },
  titulo: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '700',
  },
  subtitulo: {
    color: colors.textMuted,
    fontSize: 13,
  },
  lista: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  tarjeta: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  filaSuperior: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  izquierda: {
    gap: 2,
  },
  fecha: {
    color: colors.text,
    fontSize: fontSize.subtitle,
    fontWeight: '700',
  },
  cantidad: {
    color: colors.textMuted,
    fontSize: 13,
  },
  total: {
    color: colors.text,
    fontSize: fontSize.subtitle,
    fontWeight: '700',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeTexto: {
    fontSize: 11,
    fontWeight: '700',
  },
  error: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: '#FDE8E8',
  },
  errorTexto: {
    color: colors.danger,
    fontSize: 13,
  },
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.xxl,
  },
  vacioTitulo: {
    color: colors.text,
    fontSize: fontSize.subtitle,
    fontWeight: '600',
  },
  vacioTexto: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    lineHeight: 22,
    textAlign: 'center',
  },
});
