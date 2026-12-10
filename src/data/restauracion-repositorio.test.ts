import { crearBaseDePrueba } from './__tests__/base-sqlite';
import { migrar } from './migraciones';
import { vaciarParaRestaurar } from './restauracion-repositorio';

async function sembrar(db: ReturnType<typeof crearBaseDePrueba>) {
  await db.runAsync(
    `INSERT INTO mensajes (id, device_id, creado_en, tipo, texto, estado_parseo)
     VALUES ('m1', 'd1', '2026-12-09T12:00:00.000Z', 'texto', 'aceite', 'interpretado')`,
  );

  await db.runAsync(
    `INSERT INTO gastos (id, mensaje_id, fecha, creado_en, actualizado_en, monto_menor, moneda, concepto)
     VALUES ('g1', 'm1', '2026-12-09', '2026-12-09T12:00:00.000Z', '2026-12-09T12:00:00.000Z', 100, 'COP', 'aceite')`,
  );

  await db.runAsync(
    `INSERT INTO gastos_historial (id, gasto_id, campo, creado_en)
     VALUES ('h1', 'g1', 'monto', '2026-12-09T12:00:00.000Z')`,
  );

  await db.runAsync(
    `INSERT INTO outbox (entidad, entidad_id, tipo, payload)
     VALUES ('gasto', 'g1', 'insert', '{}')`,
  );
}

async function contar(db: ReturnType<typeof crearBaseDePrueba>, tabla: string) {
  const fila = await db.getFirstAsync<{ total: number }>(
    `SELECT COUNT(*) AS total FROM ${tabla}`,
  );
  return fila?.total ?? -1;
}

describe('vaciarParaRestaurar', () => {
  it('deja las tablas de datos y el outbox vacíos', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);
    await sembrar(db);

    await vaciarParaRestaurar(db);

    expect(await contar(db, 'gastos_historial')).toBe(0);
    expect(await contar(db, 'gastos')).toBe(0);
    expect(await contar(db, 'mensajes')).toBe(0);
    expect(await contar(db, 'categorias')).toBe(0);
    expect(await contar(db, 'outbox')).toBe(0);
  });

  it('conserva el device_id y los metadatos', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);
    await db.runAsync(
      `INSERT INTO meta (clave, valor) VALUES ('device_id', 'd1')`,
    );

    await vaciarParaRestaurar(db);

    const fila = await db.getFirstAsync<{ valor: string }>(
      `SELECT valor FROM meta WHERE clave = 'device_id'`,
    );
    expect(fila?.valor).toBe('d1');
  });

  it('vuelve a dejar los mensajes y los gastos protegidos', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);
    await sembrar(db);

    await vaciarParaRestaurar(db);

    await db.runAsync(
      `INSERT INTO mensajes (id, device_id, creado_en, tipo, texto)
       VALUES ('m2', 'd1', '2026-12-09T13:00:00.000Z', 'texto', 'filtro')`,
    );
    await db.runAsync(
      `INSERT INTO gastos (id, mensaje_id, fecha, creado_en, actualizado_en, monto_menor, moneda, concepto)
       VALUES ('g2', 'm2', '2026-12-09', '2026-12-09T13:00:00.000Z', '2026-12-09T13:00:00.000Z', 200, 'COP', 'filtro')`,
    );

    await expect(db.runAsync(`DELETE FROM mensajes`)).rejects.toThrow();
    await expect(db.runAsync(`DELETE FROM gastos`)).rejects.toThrow();
  });
});
