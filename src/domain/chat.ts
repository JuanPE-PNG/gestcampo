/**
 * Ítems del chat para la lista invertida.
 *
 * La lista se dibuja del más nuevo al más viejo, así que el separador de día
 * va **después** del último mensaje de cada jornada: al invertir la lista, el
 * separador queda arriba del primer mensaje del día.
 */

import { fechaLocalDeInstante } from './fechas';
import type { Mensaje } from './types';

export type ItemChat =
  | { tipo: 'mensaje'; mensaje: Mensaje }
  | { tipo: 'fecha'; fecha: string };

export function itemsDeChat(mensajes: Mensaje[]): ItemChat[] {
  const items: ItemChat[] = [];

  for (let i = 0; i < mensajes.length; i++) {
    const mensaje = mensajes[i];
    const fecha = fechaLocalDeInstante(mensaje.creadoEn);

    items.push({ tipo: 'mensaje', mensaje });

    const siguiente = mensajes[i + 1];

    if (!siguiente || fechaLocalDeInstante(siguiente.creadoEn) !== fecha) {
      items.push({ tipo: 'fecha', fecha });
    }
  }

  return items;
}
