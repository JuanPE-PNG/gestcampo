/**
 * Restauración de una copia del servidor (F6.2).
 *
 * El servidor aplica la copia y devuelve cuántas filas quedaron. La app solo
 * necesita validar la respuesta y después vaciar lo local para volver a bajar.
 */

import { esNivelBackup, type NivelBackup } from './backups';

export type ResultadoRestauracion = {
  backupId: string;
  nivel: NivelBackup;
  /** Instante ISO en que se creó la copia restaurada. */
  creadoEn: string;
  hash: string;
  /** Copia manual que el servidor creó antes de restaurar. */
  previoId: string;
  categorias: number;
  mensajes: number;
  gastos: number;
  historial: number;
};

function objeto(valor: unknown): Record<string, unknown> {
  if (typeof valor !== 'object' || valor === null) {
    throw new Error('Respuesta de restauración inválida.');
  }
  return valor as Record<string, unknown>;
}

function conteo(valor: unknown): number {
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero < 0) {
    throw new Error('Respuesta de restauración inválida.');
  }
  return numero;
}

export function interpretarRespuestaRestauracion(
  data: unknown,
): ResultadoRestauracion {
  const respuesta = objeto(data);
  const restaurado = objeto(respuesta.restaurado);
  const previo = objeto(respuesta.previo);

  if (
    typeof restaurado.id !== 'string' ||
    !esNivelBackup(restaurado.nivel) ||
    typeof restaurado.creado_en !== 'string' ||
    typeof restaurado.hash !== 'string' ||
    typeof previo.id !== 'string'
  ) {
    throw new Error('Respuesta de restauración inválida.');
  }

  return {
    backupId: restaurado.id,
    nivel: restaurado.nivel,
    creadoEn: restaurado.creado_en,
    hash: restaurado.hash,
    previoId: previo.id,
    categorias: conteo(respuesta.categorias),
    mensajes: conteo(respuesta.mensajes),
    gastos: conteo(respuesta.gastos),
    historial: conteo(respuesta.historial),
  };
}
