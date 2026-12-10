import { getDb } from '@/data/db-expo';
import { guardarMeta, obtenerMeta } from '@/data/meta-repositorio';
import {
  contarMensajesEntre,
  listarMensajesDesde,
  listarMensajesEntre,
} from '@/data/mensajes-repositorio';
import type { BaseDatos } from '@/data/tipos';
import { fechaLocalDeInstante, fechaLocalHoy } from '@/domain/fechas';
import type { Mensaje } from '@/domain/types';

const CLAVE_CHAT_DESDE = 'chat_desde';
const CLAVE_SEGMENTOS = 'chat_segmentos';

/** Un tramo del chat del día: desde un “Nuevo” hasta el siguiente. */
export type SegmentoChat = {
  /** Instante de inicio; sirve de identificador. */
  id: string;
  desde: string;
  /** Inicio del segmento siguiente, o null si es el actual. */
  hasta: string | null;
  cantidad: number;
  actual: boolean;
};

/** Instante ISO del inicio del día local. */
function inicioDelDia(): string {
  const fecha = new Date();
  fecha.setHours(0, 0, 0, 0);
  return fecha.toISOString();
}

async function leerSegmentos(db: BaseDatos): Promise<string[]> {
  const valor = await obtenerMeta(db, CLAVE_SEGMENTOS);
  if (!valor) return [];

  try {
    const lista: unknown = JSON.parse(valor);
    if (!Array.isArray(lista)) return [];
    return lista.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

/** Segmentos de hoy, ordenados, con el actual incluido. */
async function segmentosDeHoy(
  db: BaseDatos,
  actual: string,
): Promise<string[]> {
  const hoy = fechaLocalHoy();
  const delDia = (await leerSegmentos(db))
    .filter((segmento) => fechaLocalDeInstante(segmento) === hoy)
    .sort();

  if (!delDia.includes(actual)) delDia.push(actual);

  return delDia.sort();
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
  }

  const segmentos = await segmentosDeHoy(db, desde);
  await guardarMeta(db, CLAVE_CHAT_DESDE, desde);
  await guardarMeta(db, CLAVE_SEGMENTOS, JSON.stringify(segmentos));

  return listarMensajesDesde(db, desde);
}

/** Empieza un chat nuevo sin borrar los mensajes anteriores. */
export async function iniciarChatNuevo(): Promise<void> {
  const db = await getDb();
  const ahora = new Date().toISOString();
  const segmentos = await segmentosDeHoy(db, ahora);

  await guardarMeta(db, CLAVE_CHAT_DESDE, ahora);
  await guardarMeta(db, CLAVE_SEGMENTOS, JSON.stringify(segmentos));
}

/** Chats de hoy, del más nuevo al más viejo, para el selector. */
export async function cargarSegmentosDelDia(): Promise<SegmentoChat[]> {
  const db = await getDb();
  const actual = await obtenerMeta(db, CLAVE_CHAT_DESDE);

  if (!actual) return [];

  const segmentos = await segmentosDeHoy(db, actual);
  await guardarMeta(db, CLAVE_SEGMENTOS, JSON.stringify(segmentos));

  const resultado: SegmentoChat[] = [];

  for (let i = 0; i < segmentos.length; i++) {
    const desde = segmentos[i];
    const hasta = segmentos[i + 1] ?? null;

    resultado.push({
      id: desde,
      desde,
      hasta,
      cantidad: await contarMensajesEntre(db, desde, hasta),
      actual: desde === actual,
    });
  }

  return resultado.reverse();
}

/** Mensajes de un chat anterior. */
export async function cargarMensajesDelSegmento(
  segmento: SegmentoChat,
): Promise<Mensaje[]> {
  const db = await getDb();
  return listarMensajesEntre(db, segmento.desde, segmento.hasta);
}
