import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Aviso } from '@/components/ui/aviso';
import { Cargando, Encabezado, EstadoVacio } from '@/components/ui/estado';
import { Tarjeta } from '@/components/ui/tarjeta';
import { formatearDia } from '@/domain/fechas';
import { formatearMonto } from '@/domain/money';
import type { DiaResumen } from '@/domain/types';
import { cargarDias } from '@/services/dias';
import {
  colors,
  elevation,
  fontSize,
  fontWeight,
  lineHeight,
  radius,
  spacing,
} from '@/theme/tokens';

type Tono = 'aviso' | 'error' | 'neutro';

const BADGES: Record<Tono, { fondo: string; texto: string }> = {
  aviso: { fondo: colors.warningSurface, texto: colors.warning },
  error: { fondo: colors.dangerSurface, texto: colors.danger },
  neutro: { fondo: colors.primarySoft, texto: colors.primary },
};

function Badge({ texto, tono }: { texto: string; tono: Tono }) {
  const colores = BADGES[tono];

  return (
    <View style={[styles.badge, { backgroundColor: colores.fondo }]}>
      <Text style={[styles.badgeTexto, { color: colores.texto }]}>
        {texto}
      </Text>
    </View>
  );
}

function resumenAccesible(dia: DiaResumen): string {
  const partes = [
    formatearDia(dia.fecha),
    formatearMonto(dia.totalMenor),
    `${dia.cantidadGastos} ${dia.cantidadGastos === 1 ? 'gasto' : 'gastos'}`,
  ];

  if (dia.cantidadSinRevisar > 0) {
    partes.push(`${dia.cantidadSinRevisar} sin revisar`);
  }
  if (dia.cantidadSinMonto > 0) {
    partes.push(`${dia.cantidadSinMonto} sin monto`);
  }
  if (dia.cantidadAnulados > 0) {
    partes.push(`${dia.cantidadAnulados} anulados`);
  }

  return partes.join(', ');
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
      accessibilityLabel={resumenAccesible(dia)}
      accessibilityHint="Abre el detalle del día"
      style={({ pressed }) => pressed && styles.presionado}>
      <Tarjeta estilo={styles.tarjetaDia}>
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
                tono="aviso"
              />
            ) : null}
            {dia.cantidadSinMonto > 0 ? (
              <Badge
                texto={`${dia.cantidadSinMonto} sin monto`}
                tono="error"
              />
            ) : null}
            {dia.cantidadAnulados > 0 ? (
              <Badge texto={`${dia.cantidadAnulados} anulados`} tono="neutro" />
            ) : null}
          </View>
        ) : null}
      </Tarjeta>
    </Pressable>
  );
}

export default function DiasScreen() {
  const [dias, setDias] = useState<DiaResumen[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const resumenes = await cargarDias();
      setDias(resumenes);
      setError(null);
    } catch {
      setError('No se pudieron cargar los días.');
    } finally {
      setCargando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const abrirDia = (fecha: string) => {
    router.push({ pathname: '/dia/[fecha]', params: { fecha } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.encabezado}>
        <Encabezado
          titulo="Días"
          subtitulo="Cada fecha con lo que se gastó."
        />
      </View>

      {error ? (
        <View style={styles.banner}>
          <Aviso
            tipo="error"
            texto={error}
            accion={{ titulo: 'Reintentar', onPress: () => void cargar() }}
          />
        </View>
      ) : null}

      {cargando ? (
        <Cargando texto="Cargando los días…" />
      ) : dias.length === 0 ? (
        <EstadoVacio
          icono="calendar-outline"
          titulo="Todavía no hay días"
          texto="Anota un gasto en el chat y aparecerá aquí con su total."
        />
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
  },
  banner: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  lista: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  presionado: {
    opacity: 0.8,
  },
  tarjetaDia: {
    padding: spacing.lg,
    gap: spacing.md,
    elevation: elevation.card,
  },
  filaSuperior: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  izquierda: {
    flex: 1,
    gap: 2,
  },
  fecha: {
    color: colors.text,
    fontSize: fontSize.subtitle,
    lineHeight: lineHeight.subtitle,
    fontWeight: fontWeight.bold,
  },
  cantidad: {
    color: colors.textMuted,
    fontSize: 13,
  },
  total: {
    color: colors.text,
    fontSize: fontSize.subtitle,
    lineHeight: lineHeight.subtitle,
    fontWeight: fontWeight.bold,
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
    fontWeight: fontWeight.bold,
  },
});
