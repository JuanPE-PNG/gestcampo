import * as Crypto from 'expo-crypto';

import { getDb } from '@/data/db-expo';
import { obtenerDeviceId } from '@/data/dispositivo';
import { insertarMensaje, listarMensajes } from '@/data/mensajes-repositorio';
import type { Mensaje } from '@/domain/types';

/** Guarda un mensaje de texto en el teléfono. No necesita red. */
export async function enviarMensaje(texto: string): Promise<Mensaje> {
  const db = await getDb();
  const deviceId = await obtenerDeviceId(db, () => Crypto.randomUUID());

  const mensaje: Mensaje = {
    id: Crypto.randomUUID(),
    deviceId,
    creadoEn: new Date().toISOString(),
    tipo: 'texto',
    texto: texto.trim(),
    audioUri: null,
    estadoParseo: 'pendiente',
  };

  await insertarMensaje(db, mensaje);
  return mensaje;
}

/** Trae los mensajes del más nuevo al más viejo. */
export async function cargarMensajes(): Promise<Mensaje[]> {
  const db = await getDb();
  return listarMensajes(db);
}
