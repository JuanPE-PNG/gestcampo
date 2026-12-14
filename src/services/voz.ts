import * as Crypto from 'expo-crypto';

import { listarCategorias } from '@/data/categorias-repositorio';
import { getDb } from '@/data/db-expo';
import {
  insertarGastos,
  listarGastosPorMensaje,
} from '@/data/gastos-repositorio';
import {
  guardarTranscripcion,
  listarMensajes,
  marcarEstadoParseo,
} from '@/data/mensajes-repositorio';
import { guardarMeta, obtenerMeta } from '@/data/meta-repositorio';
import { gastosDesdeParseo } from '@/domain/gastos/desde-mensaje';
import { parsearMensaje } from '@/domain/parser/parser';
import type { Gasto, Mensaje } from '@/domain/types';
import { transcribirNota } from '@/voz/transcribir';

export type ResultadoVoz = {
  mensaje: Mensaje;
  gastos: Gasto[];
};

export type ErrorVoz = {
  mensaje: string;
  fecha: string;
  /** Datos del audio que falló, para diagnosticar. */
  detalle?: string;
};

/** Evita dos transcripciones simultáneas de la misma nota. */
const enProceso = new Set<string>();

const CLAVE_ERROR = 'voz_ultimo_error';

export function estaProcesandoVoz(mensajeId: string): boolean {
  return enProceso.has(mensajeId);
}

function mensajeDe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function anotarError(mensaje: string, detalle?: string): Promise<void> {
  const db = await getDb();
  const registro: ErrorVoz = {
    mensaje,
    fecha: new Date().toISOString(),
    detalle,
  };
  await guardarMeta(db, CLAVE_ERROR, JSON.stringify(registro));
}

/** Describe el audio de la última grabación para el diagnóstico. */
async function detalleDelAudio(): Promise<string | undefined> {
  try {
    const db = await getDb();
    const valor = await obtenerMeta(db, 'voz_ultima_meta');
    if (!valor) return undefined;

    const dato = JSON.parse(valor) as Record<string, unknown>;
    const sampleRate = Number(dato.sampleRate);
    const channels = Number(dato.channels);
    const duration = Number(dato.duration);

    if (!Number.isFinite(sampleRate)) return undefined;

    const canales = Number.isFinite(channels) ? channels : '?';
    const segundos = Number.isFinite(duration)
      ? `, ${duration.toFixed(1)} s`
      : '';

    return `${sampleRate} Hz, ${canales} canal(es)${segundos}`;
  } catch {
    return undefined;
  }
}

async function limpiarError(): Promise<void> {
  const db = await getDb();
  await guardarMeta(db, CLAVE_ERROR, '');
}

/** Último error de transcripción, para mostrarlo en Ajustes. */
export async function leerUltimoErrorVoz(): Promise<ErrorVoz | null> {
  try {
    const db = await getDb();
    const valor = await obtenerMeta(db, CLAVE_ERROR);

    if (!valor) return null;

    const dato: unknown = JSON.parse(valor);
    if (typeof dato !== 'object' || dato === null) return null;

    const registro = dato as Record<string, unknown>;
    if (
      typeof registro.mensaje !== 'string' ||
      typeof registro.fecha !== 'string'
    ) {
      return null;
    }

    return {
      mensaje: registro.mensaje,
      fecha: registro.fecha,
      detalle:
        typeof registro.detalle === 'string' ? registro.detalle : undefined,
    };
  } catch {
    return null;
  }
}
/**
 * Transcribe una nota ya guardada, la interpreta y crea sus gastos.
 *
 * El audio y el texto del mensaje no se tocan: la transcripción se guarda
 * aparte, como interpretación. Si falla, el mensaje queda `con_error`, no se
 * pierde la nota y el motivo queda anotado para Ajustes.
 */
export async function procesarNotaDeVoz(
  mensaje: Mensaje,
): Promise<ResultadoVoz> {
  if (mensaje.tipo !== 'audio' || !mensaje.audioUri) {
    throw new Error('El mensaje no es una nota de voz.');
  }

  if (enProceso.has(mensaje.id)) {
    throw new Error('La nota ya se está transcribiendo.');
  }

  enProceso.add(mensaje.id);

  try {
    const db = await getDb();
    const texto = await transcribirNota(mensaje.audioUri);
    await guardarTranscripcion(db, mensaje.id, texto);
    await limpiarError().catch(() => {});

    const existentes = await listarGastosPorMensaje(db, mensaje.id);
    let gastos = existentes;

    if (existentes.length === 0) {
      const categorias = await listarCategorias(db);
      const resultado = parsearMensaje(texto, { categorias });
      gastos = gastosDesdeParseo({ ...mensaje, transcripcion: texto }, resultado, {
        id: () => Crypto.randomUUID(),
        ahora: () => new Date().toISOString(),
      });

      await insertarGastos(db, gastos);
    }

    await marcarEstadoParseo(db, mensaje.id, 'interpretado');

    return {
      mensaje: {
        ...mensaje,
        transcripcion: texto,
        estadoParseo: 'interpretado',
      },
      gastos,
    };
  } catch (error) {
    const db = await getDb();
    await marcarEstadoParseo(db, mensaje.id, 'con_error');
    await anotarError(mensajeDe(error), await detalleDelAudio()).catch(
      () => {},
    );
    throw error;
  } finally {
    enProceso.delete(mensaje.id);
  }
}

/** Reintenta la nota más reciente que todavía no tiene transcripción. */
export async function reintentarUltimaNota(): Promise<ResultadoVoz> {
  const db = await getDb();
  const mensajes = await listarMensajes(db, 200);

  const pendiente = mensajes.find(
    (mensaje) =>
      mensaje.tipo === 'audio' && mensaje.audioUri && !mensaje.transcripcion,
  );

  if (!pendiente) {
    throw new Error('No hay notas de voz pendientes de transcribir.');
  }

  return procesarNotaDeVoz(pendiente);
}
