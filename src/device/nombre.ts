import * as Device from 'expo-device';

export const NOMBRE_DISPOSITIVO = Device.modelName
  ? `${Device.modelName} (Android)`
  : 'Teléfono Android';
