import { crearBaseDePrueba } from './__tests__/base-sqlite';
import { guardarLicencia, leerLicencia } from './licencia-repositorio';
import { migrar } from './migraciones';

const licencia = {
  cuentaId: 'cuenta-1',
  plan: 'anual',
  vence: '2027-12-09',
  estado: 'vigente' as const,
  consultadaEn: '2026-12-09T12:00:00.000Z',
};

describe('licencia local', () => {
  it('guarda y lee la licencia de la misma cuenta', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);

    expect(await leerLicencia(db, 'cuenta-1')).toBeNull();

    await guardarLicencia(db, licencia);
    expect(await leerLicencia(db, 'cuenta-1')).toEqual(licencia);
  });

  it('no devuelve la licencia a otra cuenta', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);

    await guardarLicencia(db, licencia);
    expect(await leerLicencia(db, 'cuenta-2')).toBeNull();
  });
});
