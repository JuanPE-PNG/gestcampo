import { getDb } from '@/data/db-expo';
import { guardarMeta, obtenerMeta } from '@/data/meta-repositorio';
import { listarMensajesDesde } from '@/data/mensajes-repositorio';
import { fechaLocalDeInstante, fechaLocalHoy } from '@/domain/fechas';
import type { Mensaje } from '@/domain/types';

const CLAVE_CHAT_DESDE = 'chat_desde';

/** Instante ISO del inicio del día local. */
function inicioDelDia(): string {
  const fecha = new Date();
  fecha.setHours(0, 0, 0, 0);
  return fecha.toISOString();
}

/**
 * Mensajes del chat actual.
 *
 * El chat es una vista, no un almacén aparte: se muestran los mensajes desde
 * el último “Nuevo chat” o desde el inicio del día. Nada se borra.
 */
export async function cargarChat(): Promise<Mensaje[]> {
  const db = await getDb();
  const hoy = fechaLocalHoy();
  let desde = await obtenerMeta(db, CLAVE_CHAT_DESDE);

  if (!desde || fechaLocalDeInstante(desde) !== hoy) {
    desde = inicioDelDia();
    await guardarMeta(db, CLAVE_CHAT_DESDE, desde);
  }

  return listarMensajesDesde(db, desde);
}

/** Empieza un chat nuevo sin borrar los mensajes anteriores. */
export async function iniciarChatNuevo(): Promise<void> {
  const db = await getDb();
  await guardarMeta(db, CLAVE_CHAT_DESDE, new Date().toISOString());
}
