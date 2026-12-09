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
  estado_parseo: string;
};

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
       id, device_id, creado_en, tipo, texto, audio_uri, estado_parseo
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      mensaje.id,
      mensaje.deviceId,
      mensaje.creadoEn,
      mensaje.tipo,
      mensaje.texto,
      mensaje.audioUri,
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
    `SELECT id, device_id, creado_en, tipo, texto, audio_uri, estado_parseo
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
    `SELECT id, device_id, creado_en, tipo, texto, audio_uri, estado_parseo
     FROM mensajes
     WHERE creado_en >= ?
     ORDER BY creado_en DESC, rowid DESC
     LIMIT ?`,
    [desde, limite],
  );

  return filas.map(aMensaje);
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
