import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import {
  generarBase64Excel,
  nombreArchivoExcel,
} from '@/domain/informes/excel';
import type { Informe } from '@/domain/informes/informe';

/** Genera el Excel en el teléfono y devuelve su ruta local. */
export async function generarExcelInforme(
  informe: Informe,
): Promise<string> {
  const base64 = generarBase64Excel(informe);
  const directorio =
    FileSystem.documentDirectory ?? FileSystem.cacheDirectory;

  if (!directorio) {
    throw new Error('No hay almacenamiento disponible.');
  }

  const uri = `${directorio}${nombreArchivoExcel(informe)}`;
  await FileSystem.writeAsStringAsync(uri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return uri;
}

/** Abre la hoja de compartir del sistema con el Excel. */
export async function compartirExcel(
  uri: string,
  titulo: string,
): Promise<void> {
  const disponible = await Sharing.isAvailableAsync();
  if (!disponible) {
    throw new Error('Compartir no está disponible en este dispositivo.');
  }

  await Sharing.shareAsync(uri, {
    mimeType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: titulo,
    UTI: 'org.openxmlformats.spreadsheetml.sheet',
  });
}
