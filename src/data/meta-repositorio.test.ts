import { crearBaseDePrueba } from './__tests__/base-sqlite';
import { guardarMeta, obtenerMeta } from './meta-repositorio';
import { migrar } from './migraciones';

describe('metadatos locales', () => {
  it('guarda, lee y reemplaza un valor', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);

    expect(await obtenerMeta(db, 'chat_desde')).toBeNull();

    await guardarMeta(db, 'chat_desde', '2026-11-28T05:00:00.000Z');
    expect(await obtenerMeta(db, 'chat_desde')).toBe('2026-11-28T05:00:00.000Z');

    await guardarMeta(db, 'chat_desde', '2026-11-28T18:00:00.000Z');
    expect(await obtenerMeta(db, 'chat_desde')).toBe('2026-11-28T18:00:00.000Z');
  });
});
