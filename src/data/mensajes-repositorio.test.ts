import type { Mensaje } from '@/domain/types';

import { crearBaseDePrueba } from './__tests__/base-sqlite';
import { migrar } from './migraciones';
import {
  contarMensajes,
  contarMensajesEntre,
  insertarMensaje,
  listarMensajes,
  listarMensajesDesde,
  listarMensajesEntre,
  marcarEstadoParseo,
} from './mensajes-repositorio';
import { listarPendientes } from './outbox-repositorio';

function crearMensaje(parcial: Partial<Mensaje> = {}): Mensaje {
  return {
    id: 'm1',
    deviceId: 'd1',
    creadoEn: '2026-01-01T10:00:00.000Z',
    tipo: 'texto',
    texto: 'aceite 45.000',
    audioUri: null,
    transcripcion: null,
    estadoParseo: 'pendiente',
    ...parcial,
  };
}

async function baseDePrueba() {
  const db = crearBaseDePrueba();
  await migrar(db);
  return db;
}

describe('repositorio de mensajes', () => {
  it('guarda y recupera un mensaje', async () => {
    const db = await baseDePrueba();
    const mensaje = crearMensaje();

    await insertarMensaje(db, mensaje);
    const [recuperado] = await listarMensajes(db);

    expect(recuperado).toEqual(mensaje);
  });

  it('ordena del más nuevo al más viejo', async () => {
    const db = await baseDePrueba();
    await insertarMensaje(
      db,
      crearMensaje({ id: 'a', creadoEn: '2026-01-01T10:00:00.000Z' }),
    );
    await insertarMensaje(
      db,
      crearMensaje({ id: 'b', creadoEn: '2026-01-01T11:00:00.000Z' }),
    );

    const lista = await listarMensajes(db);
    expect(lista.map((mensaje) => mensaje.id)).toEqual(['b', 'a']);
  });

  it('conserva tildes, signos y saltos de línea', async () => {
    const db = await baseDePrueba();
    const texto = 'Reparación de la motosierra: $45.000, ¿ok?\nsegunda línea';
    await insertarMensaje(db, crearMensaje({ texto }));

    const [recuperado] = await listarMensajes(db);
    expect(recuperado.texto).toBe(texto);
  });

  it('rechaza identificadores duplicados', async () => {
    const db = await baseDePrueba();
    await insertarMensaje(db, crearMensaje());

    await expect(insertarMensaje(db, crearMensaje())).rejects.toThrow();
  });

  it('cuenta los mensajes guardados', async () => {
    const db = await baseDePrueba();
    expect(await contarMensajes(db)).toBe(0);

    await insertarMensaje(db, crearMensaje());
    expect(await contarMensajes(db)).toBe(1);
  });

  it('marca el estado de interpretación sin tocar el texto', async () => {
    const db = await baseDePrueba();
    await insertarMensaje(db, crearMensaje());

    await marcarEstadoParseo(db, 'm1', 'interpretado');

    const [recuperado] = await listarMensajes(db);
    expect(recuperado.estadoParseo).toBe('interpretado');
    expect(recuperado.texto).toBe('aceite 45.000');
  });

  it('encola el mensaje para sincronizar', async () => {
    const db = await baseDePrueba();
    await insertarMensaje(db, crearMensaje());

    const [operacion] = await listarPendientes(db);
    expect(operacion.entidad).toBe('mensaje');
    expect(operacion.tipo).toBe('insert');
    expect(operacion.payload.id).toBe('m1');
  });

  it('lista solo los mensajes creados desde un instante', async () => {
    const db = await baseDePrueba();
    await insertarMensaje(
      db,
      crearMensaje({ id: 'a', creadoEn: '2026-01-10T10:00:00.000Z' }),
    );
    await insertarMensaje(
      db,
      crearMensaje({ id: 'b', creadoEn: '2026-01-10T11:00:00.000Z' }),
    );

    const lista = await listarMensajesDesde(db, '2026-01-10T10:30:00.000Z');
    expect(lista.map((mensaje) => mensaje.id)).toEqual(['b']);
  });

  it('lista los mensajes de un segmento [desde, hasta)', async () => {
    const db = await baseDePrueba();
    await insertarMensaje(
      db,
      crearMensaje({ id: 'a', creadoEn: '2026-01-10T10:00:00.000Z' }),
    );
    await insertarMensaje(
      db,
      crearMensaje({ id: 'b', creadoEn: '2026-01-10T10:30:00.000Z' }),
    );
    await insertarMensaje(
      db,
      crearMensaje({ id: 'c', creadoEn: '2026-01-10T11:00:00.000Z' }),
    );

    const lista = await listarMensajesEntre(
      db,
      '2026-01-10T10:15:00.000Z',
      '2026-01-10T10:45:00.000Z',
    );

    expect(lista.map((mensaje) => mensaje.id)).toEqual(['b']);
  });

  it('cuenta los mensajes de un segmento y del segmento abierto', async () => {
    const db = await baseDePrueba();
    await insertarMensaje(
      db,
      crearMensaje({ id: 'a', creadoEn: '2026-01-10T10:00:00.000Z' }),
    );
    await insertarMensaje(
      db,
      crearMensaje({ id: 'b', creadoEn: '2026-01-10T11:00:00.000Z' }),
    );

    expect(
      await contarMensajesEntre(
        db,
        '2026-01-10T09:00:00.000Z',
        '2026-01-10T10:30:00.000Z',
      ),
    ).toBe(1);

    expect(
      await contarMensajesEntre(db, '2026-01-10T10:30:00.000Z', null),
    ).toBe(1);
  });
});
