import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { Informe } from '@/domain/informes/informe';
import { generarHtmlInforme } from '@/domain/informes/pdf';

/**
 * Copia el archivo a la carpeta de documentos de la app.
 * En Expo Go, la caché de expo-print queda fuera del alcance de permisos de
 * expo-sharing y el sistema rechaza compartirla.
 */
async function moverAAreaCompartible(
  origen: string,
  nombre: string,
): Promise<string> {
  const directorio = FileSystem.documentDirectory;
  if (!directorio) return origen;

  const destino = `${directorio}${nombre}`;

  try {
    await FileSystem.copyAsync({ from: origen, to: destino });
  } catch {
    const base64 = await FileSystem.readAsStringAsync(origen, {
      encoding: FileSystem.EncodingType.Base64,
    });
    await FileSystem.writeAsStringAsync(destino, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
  }

  return destino;
}

/** Genera el PDF en el teléfono y lo deja en una ruta compartible. */
export async function generarPdfInforme(informe: Informe): Promise<string> {
  const { uri } = await Print.printToFileAsync({
    html: generarHtmlInforme(informe),
  });

  return moverAAreaCompartible(
    uri,
    `gestcampo_${informe.desde}_${informe.hasta}_${Date.now()}.pdf`,
  );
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
