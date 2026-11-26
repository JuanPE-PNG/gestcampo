import type { Gasto, Mensaje } from '@/domain/types';

import { crearBaseDePrueba } from './__tests__/base-sqlite';
import {
  contarGastos,
  insertarGasto,
  insertarGastos,
  listarGastosPorMensaje,
} from './gastos-repositorio';
import { insertarMensaje } from './mensajes-repositorio';
import { migrar } from './migraciones';

const mensaje: Mensaje = {
  id: 'm1',
  deviceId: 'd1',
  creadoEn: '2026-01-15T12:00:00.000Z',
  tipo: 'texto',
  texto: 'aceite 45.000',
  audioUri: null,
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
});
