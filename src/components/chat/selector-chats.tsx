import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { SegmentoChat } from '@/services/chat';
import {
  colors,
  fontSize,
  fontWeight,
  radius,
  spacing,
  touchTarget,
} from '@/theme/tokens';

type Props = {
  visible: boolean;
  segmentos: SegmentoChat[];
  onCerrar: () => void;
  onElegir: (segmento: SegmentoChat) => void;
};

function horaDe(iso: string): string {
  const fecha = new Date(iso);
  return `${String(fecha.getHours()).padStart(2, '0')}:${String(
    fecha.getMinutes(),
  ).padStart(2, '0')}`;
}

function mensajesTexto(cantidad: number): string {
  return cantidad === 1 ? '1 mensaje' : `${cantidad} mensajes`;
}

/** Selector de los chats del día, sin salir de la pestaña. */
export function SelectorChats({
  visible,
  segmentos,
  onCerrar,
  onElegir,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCerrar}>
      <View style={styles.fondo}>
        <Pressable
          style={styles.velo}
          onPress={onCerrar}
          accessibilityRole="button"
          accessibilityLabel="Cerrar selector de chats"
        />

        <View style={styles.hoja} accessibilityViewIsModal>
          <View style={styles.encabezado}>
            <Text accessibilityRole="header" style={styles.titulo}>
              Chats de hoy
            </Text>
            <Pressable
              onPress={onCerrar}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              style={styles.cerrar}>
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>

          {segmentos.length <= 1 ? (
            <Text style={styles.vacio}>
              Todavía no hay otros chats hoy. Cuando toques “Nuevo”, el chat
              anterior queda aquí.
            </Text>
          ) : (
            <ScrollView style={styles.lista}>
              {segmentos.map((segmento, indice) => (
                <Pressable
                  key={segmento.id}
                  onPress={() => onElegir(segmento)}
                  accessibilityRole="button"
                  accessibilityLabel={`Chat de ${horaDe(segmento.desde)}, ${mensajesTexto(
                    segmento.cantidad,
                  )}${segmento.actual ? ', chat actual' : ''}`}
                  style={[
                    styles.fila,
                    indice < segmentos.length - 1 && styles.separador,
                  ]}>
                  <View style={styles.datos}>
                    <Text style={styles.hora}>
                      Chat de {horaDe(segmento.desde)}
                    </Text>
                    <Text style={styles.cantidad}>
                      {mensajesTexto(segmento.cantidad)}
                    </Text>
                  </View>

                  {segmento.actual ? (
                    <Text style={styles.actual}>Actual</Text>
                  ) : (
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={colors.textMuted}
                    />
                  )}
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  velo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  hoja: {
    maxHeight: '70%',
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    elevation: 4,
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titulo: {
    color: colors.text,
    fontSize: fontSize.subtitle,
    fontWeight: fontWeight.bold,
  },
  cerrar: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vacio: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    lineHeight: 22,
    paddingVertical: spacing.md,
  },
  lista: {
    flexGrow: 0,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: touchTarget,
    paddingVertical: spacing.md,
  },
  separador: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  datos: {
    flex: 1,
    gap: 2,
  },
  hora: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  cantidad: {
    color: colors.textMuted,
    fontSize: 12,
  },
  actual: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: fontWeight.bold,
    textTransform: 'uppercase',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    overflow: 'hidden',
  },
});
