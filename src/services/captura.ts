import * as Crypto from 'expo-crypto';

import { listarCategorias } from '@/data/categorias-repositorio';
import { getDb } from '@/data/db-expo';
import { obtenerDeviceId } from '@/data/dispositivo';
import { insertarGastos } from '@/data/gastos-repositorio';
import {
  insertarMensaje,
  listarMensajes,
  marcarEstadoParseo,
} from '@/data/mensajes-repositorio';
import { guardarMeta } from '@/data/meta-repositorio';
import { gastosDesdeParseo } from '@/domain/gastos/desde-mensaje';
import { parsearMensaje } from '@/domain/parser/parser';
import type { Gasto, Mensaje } from '@/domain/types';

export type ResultadoCaptura = {
  mensaje: Mensaje;
  gastos: Gasto[];
};

/**
 * Guarda el mensaje primero y después lo interpreta.
 * Si el parser falla, el mensaje queda igual: nunca se pierde una anotación.
 */
export async function enviarMensaje(texto: string): Promise<ResultadoCaptura> {
  const db = await getDb();
  const deviceId = await obtenerDeviceId(db, () => Crypto.randomUUID());

  const mensaje: Mensaje = {
    id: Crypto.randomUUID(),
    deviceId,
    creadoEn: new Date().toISOString(),
    tipo: 'texto',
    texto: texto.trim(),
    audioUri: null,
    transcripcion: null,
    estadoParseo: 'pendiente',
  };

  await insertarMensaje(db, mensaje);

  try {
    const categorias = await listarCategorias(db);
    const resultado = parsearMensaje(mensaje.texto, { categorias });
    const gastos = gastosDesdeParseo(mensaje, resultado, {
      id: () => Crypto.randomUUID(),
      ahora: () => new Date().toISOString(),
    });

    await insertarGastos(db, gastos);
    await marcarEstadoParseo(db, mensaje.id, 'interpretado');

    return {
      mensaje: { ...mensaje, estadoParseo: 'interpretado' },
      gastos,
    };
  } catch {
    await marcarEstadoParseo(db, mensaje.id, 'con_error');
    return { mensaje: { ...mensaje, estadoParseo: 'con_error' }, gastos: [] };
  }
}

/** Trae los mensajes del más nuevo al más viejo. */
export async function cargarMensajes(): Promise<Mensaje[]> {
  const db = await getDb();
  return listarMensajes(db);
}

export type InfoAudio = {
  sampleRate: number;
  channels: number;
  duration: number;
};

/**
 * Guarda una nota de voz ya grabada. Queda pendiente de transcripción: el
 * texto llega en la sesión de voz y recién ahí se interpreta.
 */
export async function guardarNotaDeVoz(
  uri: string,
  info?: InfoAudio,
): Promise<ResultadoCaptura> {
  const db = await getDb();
  const deviceId = await obtenerDeviceId(db, () => Crypto.randomUUID());

  if (info) {
    await guardarMeta(db, 'voz_ultima_meta', JSON.stringify(info));
  }

  const mensaje: Mensaje = {
    id: Crypto.randomUUID(),
    deviceId,
    creadoEn: new Date().toISOString(),
    tipo: 'audio',
    texto: '',
    audioUri: uri,
    transcripcion: null,
    estadoParseo: 'pendiente',
  };

  await insertarMensaje(db, mensaje);

  return { mensaje, gastos: [] };
}
