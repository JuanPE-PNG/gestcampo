import * as Haptics from 'expo-haptics';

/**
 * Vibración corta para confirmar acciones. Es opcional: si el teléfono no la
 * soporta o está desactivada, no pasa nada.
 */
export function toque(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Confirmación fuerte: se guardó algo. */
export function exito(): void {
  void Haptics.notificationAsync(
    Haptics.NotificationFeedbackType.Success,
  ).catch(() => {});
}

/** Aviso de algo que no salió. */
export function aviso(): void {
  void Haptics.notificationAsync(
    Haptics.NotificationFeedbackType.Warning,
  ).catch(() => {});
}
