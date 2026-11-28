import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { Informe } from '@/domain/informes/informe';
import { generarHtmlInforme } from '@/domain/informes/pdf';

/**
 * Genera el PDF y lo escribe en la carpeta de documentos de la app.
 *
 * En Expo Go, expo-print deja el archivo en una caché que el resto de la app
 * no puede leer. Por eso se pide el contenido en base64 y se escribe de nuevo
 * en un directorio permitido, en lugar de copiar el archivo original.
 */
export async function generarPdfInforme(informe: Informe): Promise<string> {
  const { base64 } = await Print.printToFileAsync({
    html: generarHtmlInforme(informe),
    base64: true,
  });

  if (!base64) {
    throw new Error('No se pudo obtener el contenido del PDF.');
  }

  const directorio = FileSystem.documentDirectory;
  if (!directorio) {
    throw new Error('No hay almacenamiento disponible para el PDF.');
  }

  const uri = `${directorio}gestcampo_${informe.desde}_${informe.hasta}_${Date.now()}.pdf`;
  await FileSystem.writeAsStringAsync(uri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return uri;
}

/** Abre la hoja de compartir del sistema con el PDF. */
export async function compartirPdf(
  uri: string,
  titulo: string,
): Promise<void> {
  const disponible = await Sharing.isAvailableAsync();
  if (!disponible) {
    throw new Error('Compartir no está disponible en este dispositivo.');
  }

  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: titulo,
    UTI: 'com.adobe.pdf',
  });
}
