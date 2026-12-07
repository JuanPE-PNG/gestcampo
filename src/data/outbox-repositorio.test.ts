import { crearBaseDePrueba } from './__tests__/base-sqlite';
import { migrar } from './migraciones';
import {
  contarPendientes,
  eliminarOperacion,
  encolar,
  listarPendientes,
  marcarError,
} from './outbox-repositorio';

async function base() {
  const db = crearBaseDePrueba();
  await migrar(db);
  return db;
}

describe('outbox de sincronización', () => {
  it('guarda las operaciones en orden y las devuelve parseadas', async () => {
    const db = await base();

    await encolar(db, {
      entidad: 'mensaje',
      entidadId: 'm1',
      tipo: 'insert',
      payload: { id: 'm1', texto: 'aceite 45.000' },
    });
    await encolar(db, {
      entidad: 'gasto',
      entidadId: 'g1',
      tipo: 'update',
      payload: { id: 'g1', monto_menor: 4_500_000 },
    });

    const operaciones = await listarPendientes(db);

    expect(operaciones).toHaveLength(2);
    expect(operaciones[0].entidad).toBe('mensaje');
    expect(operaciones[0].payload).toEqual({
      id: 'm1',
      texto: 'aceite 45.000',
    });
    expect(operaciones[1].entidad).toBe('gasto');
    expect(operaciones[1].tipo).toBe('update');
  });

  it('marca error, cuenta pendientes y permite eliminarlas', async () => {
    const db = await base();
    await encolar(db, {
      entidad: 'gasto',
      entidadId: 'g1',
      tipo: 'insert',
      payload: { id: 'g1' },
    });

    const [operacion] = await listarPendientes(db);
    await marcarError(db, operacion.id, 'sin conexión');

    const [conError] = await listarPendientes(db);
    expect(conError.estado).toBe('error');
    expect(conError.intentos).toBe(1);
    expect(conError.error).toBe('sin conexión');
    expect(await contarPendientes(db)).toBe(1);

    await eliminarOperacion(db, operacion.id);
    expect(await contarPendientes(db)).toBe(0);
  });
});
