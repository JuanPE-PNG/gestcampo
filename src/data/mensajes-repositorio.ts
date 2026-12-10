import type { Mensaje } from '@/domain/types';
import { mensajeAFila } from '@/sync/mapeo';

import { encolar } from './outbox-repositorio';
import type { BaseDatos } from './tipos';

type FilaMensaje = {
  id: string;
  device_id: string;
  creado_en: string;
  tipo: string;
  texto: string;
  audio_uri: string | null;
  transcripcion: string | null;
  estado_parseo: string;
};

const COLUMNAS =
  'id, device_id, creado_en, tipo, texto, audio_uri, transcripcion, estado_parseo';

function aMensaje(fila: FilaMensaje): Mensaje {
  const tipo = fila.tipo === 'audio' ? 'audio' : 'texto';
  const estadoParseo =
    fila.estado_parseo === 'interpretado' || fila.estado_parseo === 'con_error'
      ? fila.estado_parseo
      : 'pendiente';

  return {
    id: fila.id,
    deviceId: fila.device_id,
    creadoEn: fila.creado_en,
    tipo,
    texto: fila.texto,
    audioUri: fila.audio_uri,
    transcripcion: fila.transcripcion,
    estadoParseo,
  };
}

/** Inserta un mensaje. Los mensajes son inmutables: no hay update ni delete. */
export async function insertarMensaje(
  db: BaseDatos,
  mensaje: Mensaje,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO mensajes (
       id, device_id, creado_en, tipo, texto, audio_uri, transcripcion,
       estado_parseo
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      mensaje.id,
      mensaje.deviceId,
      mensaje.creadoEn,
      mensaje.tipo,
      mensaje.texto,
      mensaje.audioUri,
      mensaje.transcripcion,
      mensaje.estadoParseo,
    ],
  );

  await encolar(db, {
    entidad: 'mensaje',
    entidadId: mensaje.id,
    tipo: 'insert',
    payload: mensajeAFila(mensaje),
  });
}

/** Lista los mensajes del más nuevo al más viejo (para el chat invertido). */
export async function listarMensajes(
  db: BaseDatos,
  limite = 500,
): Promise<Mensaje[]> {
  const filas = await db.getAllAsync<FilaMensaje>(
    `SELECT ${COLUMNAS}
     FROM mensajes
     ORDER BY creado_en DESC, rowid DESC
     LIMIT ?`,
    [limite],
  );

  return filas.map(aMensaje);
}

/** Mensajes creados a partir de un instante, del más nuevo al más viejo. */
export async function listarMensajesDesde(
  db: BaseDatos,
  desde: string,
  limite = 500,
): Promise<Mensaje[]> {
  const filas = await db.getAllAsync<FilaMensaje>(
    `SELECT ${COLUMNAS}
     FROM mensajes
     WHERE creado_en >= ?
     ORDER BY creado_en DESC, rowid DESC
     LIMIT ?`,
    [desde, limite],
  );

  return filas.map(aMensaje);
}

/**
 * Mensajes de un segmento: `[desde, hasta)`. Si `hasta` es null, hasta ahora.
 * Es lo que usa el selector de chats anteriores del mismo día.
 */
export async function listarMensajesEntre(
  db: BaseDatos,
  desde: string,
  hasta: string | null,
  limite = 500,
): Promise<Mensaje[]> {
  const filas = hasta
    ? await db.getAllAsync<FilaMensaje>(
        `SELECT ${COLUMNAS}
         FROM mensajes
         WHERE creado_en >= ? AND creado_en < ?
         ORDER BY creado_en DESC, rowid DESC
         LIMIT ?`,
        [desde, hasta, limite],
      )
    : await db.getAllAsync<FilaMensaje>(
        `SELECT ${COLUMNAS}
         FROM mensajes
         WHERE creado_en >= ?
         ORDER BY creado_en DESC, rowid DESC
         LIMIT ?`,
        [desde, limite],
      );

  return filas.map(aMensaje);
}

/** Cantidad de mensajes de un segmento `[desde, hasta)`. */
export async function contarMensajesEntre(
  db: BaseDatos,
  desde: string,
  hasta: string | null,
): Promise<number> {
  const fila = hasta
    ? await db.getFirstAsync<{ total: number }>(
        'SELECT COUNT(*) AS total FROM mensajes WHERE creado_en >= ? AND creado_en < ?',
        [desde, hasta],
      )
    : await db.getFirstAsync<{ total: number }>(
        'SELECT COUNT(*) AS total FROM mensajes WHERE creado_en >= ?',
        [desde],
      );

  return fila?.total ?? 0;
}

export async function contarMensajes(db: BaseDatos): Promise<number> {
  const fila = await db.getFirstAsync<{ total: number }>(
    'SELECT COUNT(*) AS total FROM mensajes',
  );
  return fila?.total ?? 0;
}

/** Cambia solo el estado de interpretación; el resto del mensaje sigue inmutable. */
export async function marcarEstadoParseo(
  db: BaseDatos,
  mensajeId: string,
  estado: Mensaje['estadoParseo'],
): Promise<void> {
  await db.runAsync('UPDATE mensajes SET estado_parseo = ? WHERE id = ?', [
    estado,
    mensajeId,
  ]);
}

/**
 * Guarda la transcripción de una nota de voz. Es una interpretación del audio,
 * no el mensaje: por eso se puede reescribir y no se sincroniza.
 */
export async function guardarTranscripcion(
  db: BaseDatos,
  mensajeId: string,
  transcripcion: string,
): Promise<void> {
  await db.runAsync('UPDATE mensajes SET transcripcion = ? WHERE id = ?', [
    transcripcion,
    mensajeId,
  ]);
}
