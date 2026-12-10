import type { Gasto, Mensaje } from '@/domain/types';

import { crearBaseDePrueba } from './__tests__/base-sqlite';
import {
  actualizarGasto,
  anularGasto,
  contarGastos,
  insertarGasto,
  insertarGastos,
  listarGastosPorFecha,
  listarGastosEntreFechas,
  listarGastosPorMensaje,
  listarHistorial,
  marcarFechaRevisada,
  marcarRevisado,
} from './gastos-repositorio';
import { listarPendientes } from './outbox-repositorio';
import { insertarMensaje } from './mensajes-repositorio';
import { migrar } from './migraciones';

const mensaje: Mensaje = {
  id: 'm1',
  deviceId: 'd1',
  creadoEn: '2026-01-15T12:00:00.000Z',
  tipo: 'texto',
  texto: 'aceite 45.000',
  audioUri: null,
  transcripcion: null,
  estadoParseo: 'pendiente',
};

function crearGasto(parcial: Partial<Gasto> = {}): Gasto {
  return {
    id: 'g1',
    mensajeId: 'm1',
    fecha: '2026-01-15',
    creadoEn: '2026-01-15T12:00:01.000Z',
    actualizadoEn: '2026-01-15T12:00:01.000Z',
    montoMenor: 4_500_000,
    moneda: 'COP',
    concepto: 'aceite',
    categoriaId: 'insumos',
    etiqueta: null,
    equipo: 'tractor',
    cantidad: null,
    unidad: null,
    nota: null,
    confianza: { monto: 0.92, concepto: 0.85, categoria: 0.95 },
    estadoCiclo: 'propuesto',
    estadoSync: 'local',
    version: 1,
    ...parcial,
  };
}

function generador() {
  let secuencia = 0;
  return {
    id: () => `h${++secuencia}`,
    ahora: () => '2026-01-15T12:00:02.000Z',
  };
}

async function baseConMensaje() {
  const db = crearBaseDePrueba();
  await migrar(db);
  await insertarMensaje(db, mensaje);
  return db;
}

describe('repositorio de gastos', () => {
  it('guarda y recupera un gasto completo', async () => {
    const db = await baseConMensaje();
    const gasto = crearGasto();

    await insertarGasto(db, gasto);
    const [recuperado] = await listarGastosPorMensaje(db, 'm1');

    expect(recuperado).toEqual(gasto);
  });

  it('ordena los gastos del mensaje por creación', async () => {
    const db = await baseConMensaje();
    await insertarGasto(
      db,
      crearGasto({ id: 'g2', creadoEn: '2026-01-15T12:00:02.000Z' }),
    );
    await insertarGasto(
      db,
      crearGasto({ id: 'g1', creadoEn: '2026-01-15T12:00:01.000Z' }),
    );

    const gastos = await listarGastosPorMensaje(db, 'm1');
    expect(gastos.map((gasto) => gasto.id)).toEqual(['g1', 'g2']);
  });

  it('inserta varios gastos en una transacción', async () => {
    const db = await baseConMensaje();
    await insertarGastos(db, [
      crearGasto({ id: 'g1' }),
      crearGasto({ id: 'g2', concepto: 'filtro' }),
    ]);

    expect(await contarGastos(db)).toBe(2);
  });

  it('no deja gastos a medias si falla la transacción', async () => {
    const db = await baseConMensaje();

    await expect(
      insertarGastos(db, [crearGasto({ id: 'g1' }), crearGasto({ id: 'g1' })]),
    ).rejects.toThrow();

    expect(await contarGastos(db)).toBe(0);
  });

  it('exige que el mensaje exista', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);

    await expect(
      insertarGasto(db, crearGasto({ mensajeId: 'no-existe' })),
    ).rejects.toThrow();
  });

  it('exige que la categoría exista', async () => {
    const db = await baseConMensaje();

    await expect(
      insertarGasto(db, crearGasto({ categoriaId: 'no-existe' })),
    ).rejects.toThrow();
  });

  it('no permite borrar gastos: se anulan', async () => {
    const db = await baseConMensaje();
    await insertarGasto(db, crearGasto());

    await expect(
      db.runAsync('DELETE FROM gastos WHERE id = ?', ['g1']),
    ).rejects.toThrow(/anulan/);
  });

  it('actualiza campos y deja historial de cada cambio', async () => {
    const db = await baseConMensaje();
    await insertarGasto(db, crearGasto());

    const actualizado = await actualizarGasto(
      db,
      'g1',
      { montoMenor: 4_600_000, concepto: 'aceite hidráulico' },
      'se escribió mal',
      generador(),
    );

    expect(actualizado?.montoMenor).toBe(4_600_000);
    expect(actualizado?.concepto).toBe('aceite hidráulico');
    expect(actualizado?.version).toBe(2);

    const historial = await listarHistorial(db, 'g1');
    expect(historial).toHaveLength(2);
    expect(historial.map((cambio) => cambio.campo).sort()).toEqual([
      'concepto',
      'monto_menor',
    ]);
    expect(historial[0].motivo).toBe('se escribió mal');
  });

  it('no escribe nada si no hay cambios reales', async () => {
    const db = await baseConMensaje();
    await insertarGasto(db, crearGasto());

    const igual = await actualizarGasto(
      db,
      'g1',
      { concepto: 'aceite' },
      'sin cambio',
      generador(),
    );

    expect(igual?.version).toBe(1);
    expect(await listarHistorial(db, 'g1')).toHaveLength(0);
  });

  it('revierte el cambio y el historial si falla la transacción', async () => {
    const db = await baseConMensaje();
    await insertarGasto(db, crearGasto());

    await expect(
      actualizarGasto(
        db,
        'g1',
        { categoriaId: 'no-existe' },
        'categoría inválida',
        generador(),
      ),
    ).rejects.toThrow();

    const [gasto] = await listarGastosPorMensaje(db, 'm1');
    expect(gasto.categoriaId).toBe('insumos');
    expect(gasto.version).toBe(1);
    expect(await listarHistorial(db, 'g1')).toHaveLength(0);
  });

  it('anula el gasto sin borrarlo y lo registra', async () => {
    const db = await baseConMensaje();
    await insertarGasto(db, crearGasto());

    const anulado = await anularGasto(
      db,
      'g1',
      'no correspondía',
      generador(),
    );

    expect(anulado?.estadoCiclo).toBe('anulado');
    expect(anulado?.version).toBe(2);
    expect(await contarGastos(db)).toBe(1);

    const historial = await listarHistorial(db, 'g1');
    expect(historial).toHaveLength(1);
    expect(historial[0].campo).toBe('estado_ciclo');
    expect(historial[0].valorNuevo).toBe('anulado');
  });

  it('no duplica el historial si se anula dos veces', async () => {
    const db = await baseConMensaje();
    await insertarGasto(db, crearGasto());

    await anularGasto(db, 'g1', 'primera', generador());
    await anularGasto(db, 'g1', 'segunda', generador());

    expect(await listarHistorial(db, 'g1')).toHaveLength(1);
  });

  it('lista los gastos de una fecha', async () => {
    const db = await baseConMensaje();
    await insertarGastos(db, [
      crearGasto({ id: 'g1', fecha: '2026-01-10' }),
      crearGasto({ id: 'g2', fecha: '2026-01-11' }),
    ]);

    const gastos = await listarGastosPorFecha(db, '2026-01-11');
    expect(gastos.map((gasto) => gasto.id)).toEqual(['g2']);
  });

  it('lista los gastos entre dos fechas incluidas', async () => {
    const db = await baseConMensaje();
    await insertarGastos(db, [
      crearGasto({ id: 'g1', fecha: '2026-01-10' }),
      crearGasto({ id: 'g2', fecha: '2026-01-11' }),
      crearGasto({ id: 'g3', fecha: '2026-01-12' }),
    ]);

    const gastos = await listarGastosEntreFechas(
      db,
      '2026-01-10',
      '2026-01-11',
    );
    expect(gastos.map((gasto) => gasto.id)).toEqual(['g1', 'g2']);
  });

  it('marca un gasto como revisado y lo registra', async () => {
    const db = await baseConMensaje();
    await insertarGasto(db, crearGasto());

    const revisado = await marcarRevisado(db, 'g1', generador());

    expect(revisado?.estadoCiclo).toBe('revisado');
    expect(revisado?.version).toBe(2);
    expect(await listarHistorial(db, 'g1')).toHaveLength(1);
  });

  it('no vuelve a marcar un gasto anulado', async () => {
    const db = await baseConMensaje();
    await insertarGasto(db, crearGasto({ estadoCiclo: 'anulado' }));

    const igual = await marcarRevisado(db, 'g1', generador());

    expect(igual?.estadoCiclo).toBe('anulado');
    expect(await listarHistorial(db, 'g1')).toHaveLength(0);
  });

  it('marca todos los pendientes de un día', async () => {
    const db = await baseConMensaje();
    await insertarGastos(db, [
      crearGasto({ id: 'g1', fecha: '2026-01-10' }),
      crearGasto({ id: 'g2', fecha: '2026-01-10', estadoCiclo: 'revisado' }),
      crearGasto({ id: 'g3', fecha: '2026-01-10', estadoCiclo: 'anulado' }),
    ]);

    expect(await marcarFechaRevisada(db, '2026-01-10', generador())).toBe(1);

    const gastos = await listarGastosPorFecha(db, '2026-01-10');
    expect(gastos.map((gasto) => gasto.estadoCiclo)).toEqual([
      'revisado',
      'revisado',
      'anulado',
    ]);
  });

  it('encola gastos e historial para sincronizar', async () => {
    const db = await baseConMensaje();
    await insertarGasto(db, crearGasto());

    let operaciones = await listarPendientes(db);
    expect(operaciones.some((op) => op.entidad === 'gasto')).toBe(true);

    await actualizarGasto(
      db,
      'g1',
      { concepto: 'aceite hidráulico' },
      'corrección',
      generador(),
    );

    operaciones = await listarPendientes(db);
    expect(operaciones.some((op) => op.entidad === 'historial')).toBe(true);
    expect(
      operaciones.filter((op) => op.entidad === 'gasto' && op.tipo === 'update'),
    ).toHaveLength(1);
  });
});
