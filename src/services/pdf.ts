import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { Informe } from '@/domain/informes/informe';
import { generarHtmlInforme } from '@/domain/informes/pdf';

/** Genera el PDF en el teléfono y devuelve su ruta local. */
export async function generarPdfInforme(informe: Informe): Promise<string> {
  const { uri } = await Print.printToFileAsync({
    html: generarHtmlInforme(informe),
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
