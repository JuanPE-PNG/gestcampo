import type { Gasto, HistorialGasto } from '@/domain/types';
import { gastoAFila, historialAFila } from '@/sync/mapeo';

import { encolar } from './outbox-repositorio';
import type { BaseDatos, Parametro } from './tipos';
import { enTransaccion } from './transaccion';

type FilaGasto = {
  id: string;
  mensaje_id: string;
  fecha: string;
  creado_en: string;
  actualizado_en: string;
  monto_menor: number | null;
  moneda: string;
  concepto: string;
  categoria_id: string | null;
  etiqueta: string | null;
  equipo: string | null;
  cantidad: number | null;
  unidad: string | null;
  nota: string | null;
  estado_ciclo: string;
  estado_sync: string;
  confianza_monto: number;
  confianza_concepto: number;
  confianza_categoria: number;
  version: number;
};

type FilaHistorial = {
  id: string;
  gasto_id: string;
  campo: string;
  valor_anterior: string | null;
  valor_nuevo: string | null;
  motivo: string | null;
  creado_en: string;
};

export type CambiosGasto = Partial<
  Pick<
    Gasto,
    | 'montoMenor'
    | 'concepto'
    | 'categoriaId'
    | 'etiqueta'
    | 'fecha'
    | 'equipo'
    | 'cantidad'
    | 'unidad'
    | 'nota'
  >
>;

export type GeneradorGasto = {
  id: () => string;
  ahora: () => string;
};

const COLUMNAS: Record<keyof CambiosGasto, string> = {
  montoMenor: 'monto_menor',
  concepto: 'concepto',
  categoriaId: 'categoria_id',
  etiqueta: 'etiqueta',
  fecha: 'fecha',
  equipo: 'equipo',
  cantidad: 'cantidad',
  unidad: 'unidad',
  nota: 'nota',
};

function aGasto(fila: FilaGasto): Gasto {
  return {
    id: fila.id,
    mensajeId: fila.mensaje_id,
    fecha: fila.fecha,
    creadoEn: fila.creado_en,
    actualizadoEn: fila.actualizado_en,
    montoMenor: fila.monto_menor,
    moneda: fila.moneda,
    concepto: fila.concepto,
    categoriaId: fila.categoria_id,
    etiqueta: fila.etiqueta,
    equipo: fila.equipo,
    cantidad: fila.cantidad,
    unidad: fila.unidad,
    nota: fila.nota,
    confianza: {
      monto: fila.confianza_monto,
      concepto: fila.confianza_concepto,
      categoria: fila.confianza_categoria,
    },
    estadoCiclo:
      fila.estado_ciclo === 'revisado' || fila.estado_ciclo === 'anulado'
        ? fila.estado_ciclo
        : 'propuesto',
    estadoSync:
      fila.estado_sync === 'en_cola' ||
      fila.estado_sync === 'sincronizado' ||
      fila.estado_sync === 'error'
        ? fila.estado_sync
        : 'local',
    version: fila.version,
  };
}

function aTexto(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  return String(valor);
}

function aParametro(valor: unknown): Parametro {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === 'number' || typeof valor === 'string') return valor;
  return String(valor);
}

type DatosHistorial = {
  id: string;
  gastoId: string;
  campo: string;
  anterior: string | null;
  nuevo: string | null;
  motivo: string;
  creadoEn: string;
};

async function insertarHistorial(
  db: BaseDatos,
  datos: DatosHistorial,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO gastos_historial (
       id, gasto_id, campo, valor_anterior, valor_nuevo, motivo, creado_en
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      datos.id,
      datos.gastoId,
      datos.campo,
      datos.anterior,
      datos.nuevo,
      datos.motivo,
      datos.creadoEn,
    ],
  );

  await encolar(db, {
    entidad: 'historial',
    entidadId: datos.id,
    tipo: 'insert',
    payload: historialAFila({
      id: datos.id,
      gastoId: datos.gastoId,
      campo: datos.campo,
      valorAnterior: datos.anterior,
      valorNuevo: datos.nuevo,
      motivo: datos.motivo,
      creadoEn: datos.creadoEn,
    }),
  });
}

export async function insertarGasto(
  db: BaseDatos,
  gasto: Gasto,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO gastos (
       id, mensaje_id, fecha, creado_en, actualizado_en, monto_menor, moneda,
       concepto, categoria_id, etiqueta, equipo, cantidad, unidad, nota,
       estado_ciclo, estado_sync, confianza_monto, confianza_concepto,
       confianza_categoria, version
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      gasto.id,
      gasto.mensajeId,
      gasto.fecha,
      gasto.creadoEn,
      gasto.actualizadoEn,
      gasto.montoMenor,
      gasto.moneda,
      gasto.concepto,
      gasto.categoriaId,
      gasto.etiqueta,
      gasto.equipo,
      gasto.cantidad,
      gasto.unidad,
      gasto.nota,
      gasto.estadoCiclo,
      gasto.estadoSync,
      gasto.confianza.monto,
      gasto.confianza.concepto,
      gasto.confianza.categoria,
      gasto.version,
    ],
  );

  await encolar(db, {
    entidad: 'gasto',
    entidadId: gasto.id,
    tipo: 'insert',
    payload: gastoAFila(gasto),
  });
}

/**
 * Inserta todos los gastos de un mensaje en una sola transacción.
 * Si uno falla, no queda ninguno a medias.
 */
export async function insertarGastos(
  db: BaseDatos,
  gastos: Gasto[],
): Promise<void> {
  if (gastos.length === 0) return;

  await enTransaccion(db, async () => {
    for (const gasto of gastos) {
      await insertarGasto(db, gasto);
    }
  });
}

async function obtenerGasto(
  db: BaseDatos,
  gastoId: string,
): Promise<Gasto | null> {
  const fila = await db.getFirstAsync<FilaGasto>(
    'SELECT * FROM gastos WHERE id = ?',
    [gastoId],
  );
  return fila ? aGasto(fila) : null;
}

export async function listarGastos(
  db: BaseDatos,
  limite = 2000,
): Promise<Gasto[]> {
  const filas = await db.getAllAsync<FilaGasto>(
    `SELECT *
     FROM gastos
     ORDER BY creado_en ASC, rowid ASC
     LIMIT ?`,
    [limite],
  );
  return filas.map(aGasto);
}

export async function listarGastosPorMensaje(
  db: BaseDatos,
  mensajeId: string,
): Promise<Gasto[]> {
  const filas = await db.getAllAsync<FilaGasto>(
    `SELECT *
     FROM gastos
     WHERE mensaje_id = ?
     ORDER BY creado_en ASC, rowid ASC`,
    [mensajeId],
  );

  return filas.map(aGasto);
}

/**
 * Actualiza solo los campos provistos, deja historial de cada cambio y sube
 * la versión. Si no hay cambios reales, no escribe nada.
 */
export async function actualizarGasto(
  db: BaseDatos,
  gastoId: string,
  cambios: CambiosGasto,
  motivo: string,
  generar: GeneradorGasto,
): Promise<Gasto | null> {
  const actual = await obtenerGasto(db, gastoId);
  if (!actual) return null;

  const campos = (Object.keys(COLUMNAS) as (keyof CambiosGasto)[]).filter(
    (campo) => cambios[campo] !== undefined && cambios[campo] !== actual[campo],
  );

  if (campos.length === 0) return actual;

  const ahora = generar.ahora();
  const asignaciones = campos.map((campo) => `${COLUMNAS[campo]} = ?`);
  const valores: Parametro[] = campos.map((campo) => aParametro(cambios[campo]));

  asignaciones.push('actualizado_en = ?', 'version = version + 1');
  valores.push(ahora, gastoId);

  await enTransaccion(db, async () => {
    for (const campo of campos) {
      await insertarHistorial(db, {
        id: generar.id(),
        gastoId,
        campo: COLUMNAS[campo],
        anterior: aTexto(actual[campo]),
        nuevo: aTexto(cambios[campo]),
        motivo,
        creadoEn: ahora,
      });
    }

    await db.runAsync(
      `UPDATE gastos SET ${asignaciones.join(', ')} WHERE id = ?`,
      valores,
    );

    await encolar(db, {
      entidad: 'gasto',
      entidadId: gastoId,
      tipo: 'update',
      payload: gastoAFila({
        ...actual,
        ...cambios,
        actualizadoEn: ahora,
        version: actual.version + 1,
      }),
    });
  });

  return obtenerGasto(db, gastoId);
}

export async function anularGasto(
  db: BaseDatos,
  gastoId: string,
  motivo: string,
  generar: GeneradorGasto,
): Promise<Gasto | null> {
  const actual = await obtenerGasto(db, gastoId);
  if (!actual) return null;
  if (actual.estadoCiclo === 'anulado') return actual;

  const ahora = generar.ahora();

  await enTransaccion(db, async () => {
    await insertarHistorial(db, {
      id: generar.id(),
      gastoId,
      campo: 'estado_ciclo',
      anterior: actual.estadoCiclo,
      nuevo: 'anulado',
      motivo,
      creadoEn: ahora,
    });

    await db.runAsync(
      `UPDATE gastos
       SET estado_ciclo = 'anulado', actualizado_en = ?, version = version + 1
       WHERE id = ?`,
      [ahora, gastoId],
    );

    await encolar(db, {
      entidad: 'gasto',
      entidadId: gastoId,
      tipo: 'update',
      payload: gastoAFila({
        ...actual,
        estadoCiclo: 'anulado',
        actualizadoEn: ahora,
        version: actual.version + 1,
      }),
    });
  });

  return obtenerGasto(db, gastoId);
}

export async function listarHistorial(
  db: BaseDatos,
  gastoId: string,
): Promise<HistorialGasto[]> {
  const filas = await db.getAllAsync<FilaHistorial>(
    `SELECT id, gasto_id, campo, valor_anterior, valor_nuevo, motivo, creado_en
     FROM gastos_historial
     WHERE gasto_id = ?
     ORDER BY creado_en ASC, rowid ASC`,
    [gastoId],
  );

  return filas.map((fila) => ({
    id: fila.id,
    gastoId: fila.gasto_id,
    campo: fila.campo,
    valorAnterior: fila.valor_anterior,
    valorNuevo: fila.valor_nuevo,
    motivo: fila.motivo,
    creadoEn: fila.creado_en,
  }));
}

export async function contarGastos(db: BaseDatos): Promise<number> {
  const fila = await db.getFirstAsync<{ total: number }>(
    'SELECT COUNT(*) AS total FROM gastos',
  );
  return fila?.total ?? 0;
}

export async function listarGastosPorCategoria(
  db: BaseDatos,
  categoriaId: string,
): Promise<Gasto[]> {
  const filas = await db.getAllAsync<FilaGasto>(
    `SELECT *
     FROM gastos
     WHERE categoria_id = ?
     ORDER BY creado_en ASC, rowid ASC`,
    [categoriaId],
  );
  return filas.map(aGasto);
}

export async function listarGastosPorFecha(
  db: BaseDatos,
  fecha: string,
): Promise<Gasto[]> {
  const filas = await db.getAllAsync<FilaGasto>(
    `SELECT *
     FROM gastos
     WHERE fecha = ?
     ORDER BY creado_en ASC, rowid ASC`,
    [fecha],
  );
  return filas.map(aGasto);
}

/** Gastos entre dos días locales, ambos incluidos. */
export async function listarGastosEntreFechas(
  db: BaseDatos,
  desde: string,
  hasta: string,
): Promise<Gasto[]> {
  const filas = await db.getAllAsync<FilaGasto>(
    `SELECT *
     FROM gastos
     WHERE fecha BETWEEN ? AND ?
     ORDER BY fecha ASC, creado_en ASC, rowid ASC`,
    [desde, hasta],
  );
  return filas.map(aGasto);
}

/** Marca un gasto como revisado. Si ya lo está o está anulado, no hace nada. */
export async function marcarRevisado(
  db: BaseDatos,
  gastoId: string,
  generar: GeneradorGasto,
): Promise<Gasto | null> {
  const actual = await obtenerGasto(db, gastoId);
  if (!actual) return null;
  if (actual.estadoCiclo !== 'propuesto') return actual;

  const ahora = generar.ahora();

  await enTransaccion(db, async () => {
    await insertarHistorial(db, {
      id: generar.id(),
      gastoId,
      campo: 'estado_ciclo',
      anterior: 'propuesto',
      nuevo: 'revisado',
      motivo: 'revisión',
      creadoEn: ahora,
    });

    await db.runAsync(
      `UPDATE gastos
       SET estado_ciclo = 'revisado', actualizado_en = ?, version = version + 1
       WHERE id = ?`,
      [ahora, gastoId],
    );

    await encolar(db, {
      entidad: 'gasto',
      entidadId: gastoId,
      tipo: 'update',
      payload: gastoAFila({
        ...actual,
        estadoCiclo: 'revisado',
        actualizadoEn: ahora,
        version: actual.version + 1,
      }),
    });
  });

  return obtenerGasto(db, gastoId);
}

/** Marca como revisados todos los gastos pendientes de un día. */
export async function marcarFechaRevisada(
  db: BaseDatos,
  fecha: string,
  generar: GeneradorGasto,
): Promise<number> {
  const filas = await db.getAllAsync<FilaGasto>(
    `SELECT *
     FROM gastos
     WHERE fecha = ? AND estado_ciclo = 'propuesto'
     ORDER BY creado_en ASC, rowid ASC`,
    [fecha],
  );

  if (filas.length === 0) return 0;

  const ahora = generar.ahora();

  await enTransaccion(db, async () => {
    for (const fila of filas) {
      await insertarHistorial(db, {
        id: generar.id(),
        gastoId: fila.id,
        campo: 'estado_ciclo',
        anterior: 'propuesto',
        nuevo: 'revisado',
        motivo: 'revisión del día',
        creadoEn: ahora,
      });

      await db.runAsync(
        `UPDATE gastos
         SET estado_ciclo = 'revisado', actualizado_en = ?, version = version + 1
         WHERE id = ?`,
        [ahora, fila.id],
      );

      const original = aGasto(fila);
      await encolar(db, {
        entidad: 'gasto',
        entidadId: fila.id,
        tipo: 'update',
        payload: gastoAFila({
          ...original,
          estadoCiclo: 'revisado',
          actualizadoEn: ahora,
          version: original.version + 1,
        }),
      });
    }
  });

  return filas.length;
}
