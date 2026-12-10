import type { Categoria, Gasto, Mensaje } from '@/domain/types';

import { crearBaseDePrueba } from './__tests__/base-sqlite';
import {
  eliminarCategoria,
  insertarCategoria,
  listarCategorias,
  renombrarCategoria,
  siguienteOrden,
} from './categorias-repositorio';
import { insertarGasto, listarGastosPorMensaje } from './gastos-repositorio';
import { insertarMensaje } from './mensajes-repositorio';
import { migrar } from './migraciones';

const mensaje: Mensaje = {
  id: 'm1',
  deviceId: 'd1',
  creadoEn: '2026-01-10T12:00:00.000Z',
  tipo: 'texto',
  texto: 'mercado 80.000',
  audioUri: null,
  transcripcion: null,
  estadoParseo: 'interpretado',
};

function crearGasto(parcial: Partial<Gasto> = {}): Gasto {
  return {
    id: 'g1',
    mensajeId: 'm1',
    fecha: '2026-01-10',
    creadoEn: '2026-01-10T12:00:00.000Z',
    actualizadoEn: '2026-01-10T12:00:00.000Z',
    montoMenor: 8_000_000,
    moneda: 'COP',
    concepto: 'mercado',
    categoriaId: 'mercado',
    etiqueta: null,
    equipo: null,
    cantidad: null,
    unidad: null,
    nota: null,
    confianza: { monto: 0.9, concepto: 0.9, categoria: 0.6 },
    estadoCiclo: 'propuesto',
    estadoSync: 'local',
    version: 1,
    ...parcial,
  };
}

async function base() {
  const db = crearBaseDePrueba();
  await migrar(db);
  return db;
}

describe('repositorio de categorías', () => {
  it('devuelve las categorías iniciales en orden', async () => {
    const db = await base();
    const categorias = await listarCategorias(db);

    expect(categorias).toHaveLength(5);
    expect(categorias.map((categoria) => categoria.id)).toEqual([
      'insumos',
      'reparacion-maquinaria',
      'reparacion-instrumental',
      'insumos-plantacion',
      'otros',
    ]);
  });

  it('marca “Otros” como respaldo y con fecha de creación', async () => {
    const db = await base();
    const categorias = await listarCategorias(db);
    const otros = categorias.find((categoria) => categoria.id === 'otros');

    expect(otros?.esRespaldo).toBe(true);
    expect(otros?.creadoEn).toBeTruthy();
    expect(categorias[0].esRespaldo).toBe(false);
  });

  it('crea una categoría al final del orden', async () => {
    const db = await base();
    expect(await siguienteOrden(db)).toBe(6);

    const nueva: Categoria = {
      id: 'mercado',
      nombre: 'Mercado',
      orden: 6,
      esRespaldo: false,
      creadoEn: '2026-01-10T12:00:00.000Z',
    };

    await insertarCategoria(db, nueva);
    const categorias = await listarCategorias(db);

    expect(categorias).toHaveLength(6);
    expect(categorias[5]).toEqual(nueva);
    expect(await siguienteOrden(db)).toBe(7);
  });

  it('renombra una categoría', async () => {
    const db = await base();

    await renombrarCategoria(db, 'insumos', 'Insumos de operación');
    const categorias = await listarCategorias(db);

    expect(
      categorias.find((categoria) => categoria.id === 'insumos')?.nombre,
    ).toBe('Insumos de operación');
  });

  it('no permite nombres repetidos, sin importar mayúsculas', async () => {
    const db = await base();

    await expect(
      insertarCategoria(db, {
        id: 'duplicada',
        nombre: 'INSUMOS',
        orden: 6,
        esRespaldo: false,
        creadoEn: '2026-01-10T12:00:00.000Z',
      }),
    ).rejects.toThrow();
  });

  it('no permite eliminar la categoría “Otros”', async () => {
    const db = await base();

    await expect(eliminarCategoria(db, 'otros')).rejects.toThrow(/Otros/);
  });

  it('al eliminar una categoría mueve sus gastos a “Otros” con etiqueta', async () => {
    const db = await base();
    await insertarCategoria(db, {
      id: 'mercado',
      nombre: 'Mercado',
      orden: 6,
      esRespaldo: false,
      creadoEn: '2026-01-10T12:00:00.000Z',
    });
    await insertarMensaje(db, mensaje);
    await insertarGasto(db, crearGasto());

    await eliminarCategoria(db, 'mercado');

    const [gasto] = await listarGastosPorMensaje(db, 'm1');
    expect(gasto.categoriaId).toBe('otros');
    expect(gasto.etiqueta).toBe('Mercado');

    const categorias = await listarCategorias(db);
    expect(
      categorias.find((categoria) => categoria.id === 'mercado'),
    ).toBeUndefined();
  });
});
