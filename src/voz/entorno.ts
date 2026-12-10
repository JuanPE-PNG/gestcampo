import Constants, { ExecutionEnvironment } from 'expo-constants';

/**
 * `whisper.rn` es un módulo nativo: no viene en Expo Go. La grabación sí, así
 * que en Expo Go se puede probar el micrófono, pero no la transcripción.
 */
export const ES_EXPO_GO =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export const MOTIVO_SIN_TRANSCRIPCION =
  'La transcripción de voz necesita la app de desarrollo (no funciona en Expo Go).';
