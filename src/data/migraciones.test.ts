import { crearBaseDePrueba } from './__tests__/base-sqlite';
import { migrar, VERSION_ESQUEMA } from './migraciones';

describe('migraciones', () => {
  it('crea las tablas y registra la versión del esquema', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);

    const version = await db.getFirstAsync<{ user_version: number }>(
      'PRAGMA user_version',
    );
    expect(version?.user_version).toBe(VERSION_ESQUEMA);

    const tablas = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table'",
    );
    expect(tablas.map((tabla) => tabla.name)).toEqual(
      expect.arrayContaining(['meta', 'mensajes']),
    );
  });

  it('se puede ejecutar dos veces sin romper', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);
    await expect(migrar(db)).resolves.toBeUndefined();
  });

  it('impide editar y borrar mensajes', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);

    await db.runAsync(
      `INSERT INTO mensajes (
         id, device_id, creado_en, tipo, texto, audio_uri, estado_parseo
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['m1', 'd1', '2026-01-01T00:00:00.000Z', 'texto', 'aceite', null, 'pendiente'],
    );

    await expect(
      db.runAsync('UPDATE mensajes SET texto = ? WHERE id = ?', ['otro', 'm1']),
    ).rejects.toThrow(/inmutables/);

    await expect(
      db.runAsync('DELETE FROM mensajes WHERE id = ?', ['m1']),
    ).rejects.toThrow(/inmutables/);
  });
});
