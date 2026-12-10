import type { BaseDatos } from '@/data/tipos';
import { crearBaseDePrueba } from '@/data/__tests__/base-sqlite';
import { listarGastosPorMensaje } from '@/data/gastos-repositorio';
import {
  insertarMensaje,
  listarMensajes,
} from '@/data/mensajes-repositorio';
import { migrar } from '@/data/migraciones';
import type { Mensaje } from '@/domain/types';
import { transcribirNota } from '@/voz/transcribir';

import { procesarNotaDeVoz } from './voz';

let mockDb: BaseDatos;
let mockUuid = 0;

jest.mock('@/data/db-expo', () => ({ getDb: async () => mockDb }));
jest.mock('@/voz/transcribir', () => ({ transcribirNota: jest.fn() }));
jest.mock('expo-crypto', () => ({
  randomUUID: () => `uuid-${++mockUuid}`,
}));

const transcribir = transcribirNota as jest.Mock;

function mensajeAudio(extra: Partial<Mensaje> = {}): Mensaje {
  return {
    id: 'm-audio',
    deviceId: 'd1',
    creadoEn: '2026-12-10T12:00:00.000Z',
    tipo: 'audio',
    texto: '',
    audioUri: 'file:///nota.wav',
    transcripcion: null,
    estadoParseo: 'pendiente',
    ...extra,
  };
}

beforeEach(async () => {
  mockDb = crearBaseDePrueba();
  await migrar(mockDb);
  transcribir.mockReset();
});

describe('procesarNotaDeVoz', () => {
  it('transcribe, guarda el texto y crea los gastos', async () => {
    transcribir.mockResolvedValue('aceite 45.000');

    const mensaje = mensajeAudio();
    await insertarMensaje(mockDb, mensaje);

    const resultado = await procesarNotaDeVoz(mensaje);

    expect(resultado.gastos).toHaveLength(1);
    expect(resultado.gastos[0].montoMenor).toBe(4_500_000);
    expect(resultado.gastos[0].concepto).toBe('aceite');
    expect(resultado.mensaje.transcripcion).toBe('aceite 45.000');

    const [guardado] = await listarMensajes(mockDb);
    expect(guardado.transcripcion).toBe('aceite 45.000');
    expect(guardado.estadoParseo).toBe('interpretado');
  });

  it('no duplica gastos al reintentar', async () => {
    transcribir.mockResolvedValue('aceite 45.000');

    const mensaje = mensajeAudio();
    await insertarMensaje(mockDb, mensaje);

    await procesarNotaDeVoz(mensaje);
    const segunda = await procesarNotaDeVoz(mensaje);

    expect(segunda.gastos).toHaveLength(1);
    expect(await listarGastosPorMensaje(mockDb, mensaje.id)).toHaveLength(1);
  });

  it('deja la nota en error sin gastos si no se entiende', async () => {
    transcribir.mockRejectedValue(new Error('No se entendió la nota de voz.'));

    const mensaje = mensajeAudio();
    await insertarMensaje(mockDb, mensaje);

    await expect(procesarNotaDeVoz(mensaje)).rejects.toThrow(
      'No se entendió la nota de voz.',
    );

    const [guardado] = await listarMensajes(mockDb);
    expect(guardado.estadoParseo).toBe('con_error');
    expect(guardado.transcripcion).toBeNull();
    expect(await listarGastosPorMensaje(mockDb, mensaje.id)).toHaveLength(0);
  });

  it('no procesa la misma nota dos veces a la vez', async () => {
    let liberar: ((texto: string) => void) | null = null;
    transcribir.mockReturnValue(
      new Promise<string>((resolve) => {
        liberar = resolve;
      }),
    );

    const mensaje = mensajeAudio();
    await insertarMensaje(mockDb, mensaje);

    const primera = procesarNotaDeVoz(mensaje);
    await expect(procesarNotaDeVoz(mensaje)).rejects.toThrow(
      'ya se está transcribiendo',
    );

    liberar!('aceite 45.000');
    await primera;
  });

  it('rechaza un mensaje que no es una nota de voz', async () => {
    await expect(
      procesarNotaDeVoz(mensajeAudio({ tipo: 'texto' })),
    ).rejects.toThrow('no es una nota de voz');
  });
});
