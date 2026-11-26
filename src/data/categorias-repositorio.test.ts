import { listarCategorias } from './categorias-repositorio';
import { crearBaseDePrueba } from './__tests__/base-sqlite';
import { migrar } from './migraciones';

describe('repositorio de categorías', () => {
  it('devuelve las categorías iniciales en orden', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);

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
    const db = crearBaseDePrueba();
    await migrar(db);

    const categorias = await listarCategorias(db);
    const otros = categorias.find((categoria) => categoria.id === 'otros');

    expect(otros?.esRespaldo).toBe(true);
    expect(otros?.creadoEn).toBeTruthy();
    expect(categorias[0].esRespaldo).toBe(false);
  });
});
