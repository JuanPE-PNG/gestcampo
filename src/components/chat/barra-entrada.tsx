import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { colors, fontSize, radius, spacing, touchTarget } from '@/theme/tokens';

type Props = {
  onEnviar: (texto: string) => Promise<boolean>;
  enviando: boolean;
};

export function BarraEntrada({ onEnviar, enviando }: Props) {
  const [texto, setTexto] = useState('');
  const puedeEnviar = texto.trim().length > 0 && !enviando;

  const enviar = async () => {
    if (!puedeEnviar) return;
    const guardado = await onEnviar(texto.trim());
    if (guardado) setTexto('');
  };

  return (
    <View style={styles.contenedor}>
      <TextInput
        value={texto}
        onChangeText={setTexto}
        placeholder="Ej: aceite 45.000"
        placeholderTextColor={colors.textMuted}
        style={styles.entrada}
        multiline
        maxLength={500}
        editable={!enviando}
        accessibilityLabel="Mensaje"
      />
      <Pressable
        onPress={enviar}
        disabled={!puedeEnviar}
        accessibilityRole="button"
        accessibilityLabel="Enviar mensaje"
        style={[styles.boton, !puedeEnviar && styles.botonInactivo]}>
        {enviando ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Ionicons name="send" size={20} color={colors.onPrimary} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  entrada: {
    flex: 1,
    minHeight: touchTarget,
    maxHeight: 120,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    color: colors.text,
    fontSize: fontSize.body,
    lineHeight: 22,
  },
  boton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: touchTarget / 2,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonInactivo: {
    opacity: 0.4,
  },
});
