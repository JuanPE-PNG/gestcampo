import type { Gasto, Mensaje } from '@/domain/types';

import { crearBaseDePrueba } from './__tests__/base-sqlite';
import { listarCategorias } from './categorias-repositorio';
import {
  insertarGasto,
  listarGastosPorMensaje,
  listarHistorial,
} from './gastos-repositorio';
import {
  insertarMensaje,
  listarMensajes,
} from './mensajes-repositorio';
import { migrar } from './migraciones';
import {
  aplicarCategoriasRemotas,
  aplicarGastosRemotos,
  aplicarHistorialRemoto,
  aplicarMensajesRemotos,
  eliminarCategoriasAusentes,
} from './sync-repositorio';

const mensaje: Mensaje = {
  id: 'm1',
  deviceId: 'd1',
  creadoEn: '2026-01-10T12:00:00.000Z',
  tipo: 'texto',
  texto: 'mensaje local',
  audioUri: null,
  transcripcion: null,
  estadoParseo: 'interpretado',
};

function gasto(concepto: string, version: number): Gasto {
  return {
    id: 'g1',
    mensajeId: 'm1',
    fecha: '2026-01-10',
    creadoEn: '2026-01-10T12:00:00.000Z',
    actualizadoEn: '2026-01-10T12:00:00.000Z',
    montoMenor: 1_000_000,
    moneda: 'COP',
    concepto,
    categoriaId: 'insumos',
    etiqueta: null,
    equipo: null,
    cantidad: null,
    unidad: null,
    nota: null,
    confianza: { monto: 0.9, concepto: 0.9, categoria: 0.9 },
    estadoCiclo: 'revisado',
    estadoSync: 'local',
    version,
  };
}

async function base() {
  const db = crearBaseDePrueba();
  await migrar(db);
  await insertarMensaje(db, mensaje);
  return db;
}

function gastoRemoto(concepto: string, version: number) {
  return {
    id: 'g1',
    mensaje_id: 'm1',
    fecha: '2026-01-10',
    creado_en: '2026-01-10T12:00:00.000Z',
    actualizado_en: '2026-01-10T12:00:00.000Z',
    monto_menor: 1_000_000,
    moneda: 'COP',
    concepto,
    categoria_id: 'insumos',
    etiqueta: null,
    equipo: null,
    cantidad: null,
    unidad: null,
    nota: null,
    estado_ciclo: 'revisado',
    estado_sync: 'local',
    confianza_monto: 0.9,
    confianza_concepto: 0.9,
    confianza_categoria: 0.9,
    version,
  };
}

describe('aplicar datos remotos', () => {
  it('actualiza categorías por id', async () => {
    const db = await base();

    await aplicarCategoriasRemotas(db, [
      {
        id: 'insumos',
        nombre: 'Insumos de operación',
        orden: 1,
        es_respaldo: false,
        creado_en: '2026-01-01T00:00:00.000Z',
      },
    ]);

    const categorias = await listarCategorias(db);
    expect(
      categorias.find((categoria) => categoria.id === 'insumos')?.nombre,
    ).toBe('Insumos de operación');
  });

  it('no pisa mensajes que ya existen y agrega los nuevos', async () => {
    const db = await base();

    await aplicarMensajesRemotos(db, [
      {
        id: 'm1',
        device_id: 'd1',
        creado_en: '2026-01-10T12:00:00.000Z',
        tipo: 'texto',
        texto: 'mensaje remoto',
        audio_uri: null,
        estado_parseo: 'interpretado',
      },
      {
        id: 'm2',
        device_id: 'd2',
        creado_en: '2026-01-10T13:00:00.000Z',
        tipo: 'texto',
        texto: 'otro mensaje',
        audio_uri: null,
        estado_parseo: 'interpretado',
      },
    ]);

    const mensajes = await listarMensajes(db);
    expect(mensajes).toHaveLength(2);
    expect(mensajes.find((item) => item.id === 'm1')?.texto).toBe(
      'mensaje local',
    );
  });

  it('solo actualiza un gasto si la versión remota es mayor o igual', async () => {
    const db = await base();
    await insertarGasto(db, gasto('local', 1));

    await aplicarGastosRemotos(db, [gastoRemoto('remoto', 2)]);
    let [actual] = await listarGastosPorMensaje(db, 'm1');
    expect(actual.concepto).toBe('remoto');
    expect(actual.version).toBe(2);
    expect(actual.estadoSync).toBe('sincronizado');

    await aplicarGastosRemotos(db, [gastoRemoto('viejo', 1)]);
    [actual] = await listarGastosPorMensaje(db, 'm1');
    expect(actual.concepto).toBe('remoto');
  });

  it('no duplica el historial', async () => {
    const db = await base();
    await insertarGasto(db, gasto('local', 1));

    const fila = {
      id: 'h1',
      gasto_id: 'g1',
      campo: 'monto_menor',
      valor_anterior: '1000',
      valor_nuevo: '2000',
      motivo: 'corrección',
      creado_en: '2026-01-10T12:00:00.000Z',
    };

    await aplicarHistorialRemoto(db, [fila]);
    await aplicarHistorialRemoto(db, [fila]);

    expect(await listarHistorial(db, 'g1')).toHaveLength(1);
  });

  it('elimina las categorías locales que ya no están en el servidor', async () => {
    const db = await base();

    await eliminarCategoriasAusentes(db, ['insumos', 'otros']);
    const categorias = await listarCategorias(db);

    expect(categorias.map((categoria) => categoria.id)).toEqual([
      'insumos',
      'otros',
    ]);
  });
});
