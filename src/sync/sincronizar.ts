import * as Crypto from 'expo-crypto';

import { getDb } from '@/data/db-expo';
import { obtenerDeviceId } from '@/data/dispositivo';
import { guardarMeta, obtenerMeta } from '@/data/meta-repositorio';
import {
  contarPendientes,
  eliminarOperacion,
  encolarFilaLocal,
  listarPendientes,
  marcarError,
  type EntidadSync,
  type OperacionSync,
} from '@/data/outbox-repositorio';
import {
  aplicarCategoriasRemotas,
  aplicarGastosRemotos,
  aplicarHistorialRemoto,
  aplicarMensajesRemotos,
  eliminarCategoriasAusentes,
} from '@/data/sync-repositorio';
import { enTransaccion } from '@/data/transaccion';
import { interpretarEstadoDispositivo } from '@/device/estado';
import { NOMBRE_DISPOSITIVO } from '@/device/nombre';
import { supabase } from '@/lib/supabase';
import { crearBackupAutomatico } from '@/services/backups';

const TABLAS: Record<EntidadSync, string> = {
  mensaje: 'mensajes',
  gasto: 'gastos',
  categoria: 'categorias',
  historial: 'gastos_historial',
};

const TAMANO_PAGINA = 1000;

export type ResultadoSincronizacion = {
  enviadas: number;
  recibidas: number;
  pendientes: number;
  ultima: string;
};

export class DispositivoBloqueadoError extends Error {
  constructor() {
    super('La cuenta está activa en otro teléfono.');
    this.name = 'DispositivoBloqueadoError';
  }
}

async function verificarDispositivo(db: Awaited<ReturnType<typeof getDb>>) {
  const deviceId = await obtenerDeviceId(db, () => Crypto.randomUUID());

  const { data, error } = await supabase.rpc('registrar_dispositivo', {
    p_device_id: deviceId,
    p_nombre: NOMBRE_DISPOSITIVO,
  });

  if (error) throw new Error(error.message);

  const estado = interpretarEstadoDispositivo(data);
  if (estado.estado !== 'activo') {
    throw new DispositivoBloqueadoError();
  }
}

async function enviarOperacion(
  operacion: OperacionSync,
  cuentaId: string,
): Promise<string | null> {
  const tabla = TABLAS[operacion.entidad];

  if (operacion.tipo === 'delete') {
    const { error } = await supabase
      .from(tabla)
      .delete()
      .eq('id', operacion.entidadId);
    return error?.message ?? null;
  }

  const fila = { ...operacion.payload, cuenta_id: cuentaId };

  const { error } = await supabase.from(tabla).upsert(fila, {
    onConflict: 'id',
    ignoreDuplicates:
      operacion.entidad === 'mensaje' || operacion.entidad === 'historial',
  });

  return error?.message ?? null;
}

async function prepararBackfill(db: Awaited<ReturnType<typeof getDb>>) {
  const hecho = await obtenerMeta(db, 'sync_backfill');
  if (hecho === '1') return;

  const enCola = await obtenerMeta(db, 'sync_backfill_en_cola');
  if (enCola === '1') return;

  await enTransaccion(db, async () => {
    const categorias = await db.getAllAsync<Record<string, unknown>>(
      'SELECT * FROM categorias',
    );
    for (const fila of categorias) {
      await encolarFilaLocal(db, 'categoria', fila);
    }

    const mensajes = await db.getAllAsync<Record<string, unknown>>(
      'SELECT * FROM mensajes',
    );
    for (const fila of mensajes) {
      await encolarFilaLocal(db, 'mensaje', fila);
    }

    const gastos = await db.getAllAsync<Record<string, unknown>>(
      'SELECT * FROM gastos',
    );
    for (const fila of gastos) {
      await encolarFilaLocal(db, 'gasto', fila);
    }

    const historial = await db.getAllAsync<Record<string, unknown>>(
      'SELECT * FROM gastos_historial',
    );
    for (const fila of historial) {
      await encolarFilaLocal(db, 'historial', fila);
    }
  });

  await guardarMeta(db, 'sync_backfill_en_cola', '1');
}

async function traerTodo(
  tabla: string,
  cuentaId: string,
): Promise<Record<string, unknown>[]> {
  const filas: Record<string, unknown>[] = [];

  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const { data, error } = await supabase
      .from(tabla)
      .select('*')
      .eq('cuenta_id', cuentaId)
      .order('id', { ascending: true })
      .range(desde, desde + TAMANO_PAGINA - 1);

    if (error) throw new Error(error.message);

    const pagina = (data ?? []) as Record<string, unknown>[];
    filas.push(...pagina);

    if (pagina.length < TAMANO_PAGINA) break;
  }

  return filas;
}

/**
 * Sube los cambios pendientes y luego trae todo lo del servidor.
 * El pull completo es intencional: el volumen por cuenta es chico y así la
 * restauración en un teléfono nuevo no necesita cursores.
 */
export async function ejecutarSincronizacion(): Promise<ResultadoSincronizacion> {
  const { data: sesionData, error: sesionError } =
    await supabase.auth.getSession();

  if (sesionError) throw new Error(sesionError.message);

  const cuentaId = sesionData.session?.user.id;
  if (!cuentaId) throw new Error('No hay sesión activa.');

  const db = await getDb();

  const cuentaGuardada = await obtenerMeta(db, 'cuenta_id');
  if (cuentaGuardada && cuentaGuardada !== cuentaId) {
    throw new Error(
      'Este teléfono ya tiene datos de otra cuenta. Cierra sesión y usa la cuenta original.',
    );
  }
  if (!cuentaGuardada) {
    await guardarMeta(db, 'cuenta_id', cuentaId);
  }

  await verificarDispositivo(db);
  await prepararBackfill(db);

  const pendientesIniciales = await listarPendientes(db);
  let enviadas = 0;

  for (const operacion of pendientesIniciales) {
    const error = await enviarOperacion(operacion, cuentaId);

    if (error) {
      await marcarError(db, operacion.id, error);
      throw new Error(`No se pudo subir ${operacion.entidad}: ${error}`);
    }

    await eliminarOperacion(db, operacion.id);
    enviadas++;
  }

  if ((await obtenerMeta(db, 'sync_backfill_en_cola')) === '1') {
    await guardarMeta(db, 'sync_backfill', '1');
    await guardarMeta(db, 'sync_backfill_en_cola', '0');
  }

  const [categorias, mensajes, gastos, historial] = await Promise.all([
    traerTodo('categorias', cuentaId),
    traerTodo('mensajes', cuentaId),
    traerTodo('gastos', cuentaId),
    traerTodo('gastos_historial', cuentaId),
  ]);

  await enTransaccion(db, async () => {
    await aplicarCategoriasRemotas(db, categorias);
    await aplicarMensajesRemotos(db, mensajes);
    await aplicarGastosRemotos(db, gastos);
    await aplicarHistorialRemoto(db, historial);
    await eliminarCategoriasAusentes(
      db,
      categorias.map((fila) => String(fila.id)),
    );
  });

  const ultima = new Date().toISOString();
  await guardarMeta(db, 'ultima_sincronizacion', ultima);

  // Foto del estado ya sincronizado. Es best-effort: si falla, no afecta.
  await crearBackupAutomatico();

  return {
    enviadas,
    recibidas:
      categorias.length + mensajes.length + gastos.length + historial.length,
    pendientes: await contarPendientes(db),
    ultima,
  };
}
