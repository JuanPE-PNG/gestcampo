import * as FileSystem from 'expo-file-system/legacy';

import { MODELO_VOZ } from '@/domain/voz';

export type EstadoModelo = {
  descargado: boolean;
  bytes: number;
};

/** Ruta local del modelo de Whisper. */
export function rutaDelModelo(): string {
  if (!FileSystem.documentDirectory) {
    throw new Error('No hay almacenamiento disponible para el modelo.');
  }

  return `${FileSystem.documentDirectory}${MODELO_VOZ.archivo}`;
}

export async function estadoModelo(): Promise<EstadoModelo> {
  const info = await FileSystem.getInfoAsync(rutaDelModelo());

  if (!info.exists) return { descargado: false, bytes: 0 };

  const bytes = typeof info.size === 'number' ? info.size : 0;
  return { descargado: bytes >= MODELO_VOZ.bytesMinimos, bytes };
}

/**
 * Descarga el modelo una sola vez. Después la transcripción funciona sin red.
 * Si la descarga queda incompleta, se borra para no dejar un archivo roto.
 */
export async function descargarModelo(
  alProgresar?: (fraccion: number) => void,
): Promise<void> {
  const destino = rutaDelModelo();

  await FileSystem.deleteAsync(destino, { idempotent: true }).catch(() => {});

  const descarga = FileSystem.createDownloadResumable(
    MODELO_VOZ.url,
    destino,
    {},
    (progreso) => {
      const total = progreso.totalBytesExpectedToWrite;
      if (total > 0) alProgresar?.(progreso.totalBytesWritten / total);
    },
  );

  const resultado = await descarga.downloadAsync();

  if (!resultado) {
    throw new Error('La descarga no terminó.');
  }

  const estado = await estadoModelo();

  if (!estado.descargado) {
    await FileSystem.deleteAsync(destino, { idempotent: true }).catch(() => {});
    throw new Error('El modelo quedó incompleto. Intentá de nuevo.');
  }
}
