import type { Mensaje } from './types';

import { itemsDeChat } from './chat';

const mensaje = (id: string, creadoEn: string): Mensaje => ({
  id,
  deviceId: 'd1',
  creadoEn,
  tipo: 'texto',
  texto: id,
  audioUri: null,
  transcripcion: null,
  estadoParseo: 'interpretado',
});

describe('itemsDeChat', () => {
  it('no agrega nada con la lista vacía', () => {
    expect(itemsDeChat([])).toEqual([]);
  });

  it('agrega un separador al final de cada día', () => {
    const items = itemsDeChat([
      mensaje('c', '2026-12-10T15:00:00.000Z'),
      mensaje('b', '2026-12-10T12:00:00.000Z'),
      mensaje('a', '2026-12-09T15:00:00.000Z'),
    ]);

    expect(items.map((item) => item.tipo)).toEqual([
      'mensaje',
      'mensaje',
      'fecha',
      'mensaje',
      'fecha',
    ]);

    expect(items[2]).toEqual({ tipo: 'fecha', fecha: '2026-12-10' });
    expect(items[4]).toEqual({ tipo: 'fecha', fecha: '2026-12-09' });
  });

  it('conserva el orden de los mensajes dentro del día', () => {
    const items = itemsDeChat([
      mensaje('c', '2026-12-10T15:00:00.000Z'),
      mensaje('b', '2026-12-10T12:00:00.000Z'),
    ]);

    const ids = items
      .filter((item) => item.tipo === 'mensaje')
      .map((item) => (item.tipo === 'mensaje' ? item.mensaje.id : ''));

    expect(ids).toEqual(['c', 'b']);
  });

  it('pone un solo separador cuando todos son del mismo día', () => {
    const items = itemsDeChat([
      mensaje('b', '2026-12-10T15:00:00.000Z'),
      mensaje('a', '2026-12-10T12:00:00.000Z'),
    ]);

    expect(items.filter((item) => item.tipo === 'fecha')).toHaveLength(1);
  });
});
