import { crearBaseDePrueba } from './__tests__/base-sqlite';
import { obtenerDeviceId } from './dispositivo';
import { migrar } from './migraciones';

describe('identificador del dispositivo', () => {
  it('se genera una sola vez y se reutiliza', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);
    const generar = jest.fn(() => 'device-1');

    expect(await obtenerDeviceId(db, generar)).toBe('device-1');
    expect(await obtenerDeviceId(db, generar)).toBe('device-1');
    expect(generar).toHaveBeenCalledTimes(1);
  });
});
