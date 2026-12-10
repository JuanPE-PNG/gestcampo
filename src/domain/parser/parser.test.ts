import { parsearMensaje } from './parser';
import type { Categoria } from '@/domain/types';

const categoriasBase: Categoria[] = [
  { id: 'insumos', nombre: 'Insumos', orden: 1, esRespaldo: false, creadoEn: '' },
  {
    id: 'reparacion-maquinaria',
    nombre: 'Reparación de maquinaria',
    orden: 2,
    esRespaldo: false,
    creadoEn: '',
  },
  {
    id: 'reparacion-instrumental',
    nombre: 'Reparación de instrumental',
    orden: 3,
    esRespaldo: false,
    creadoEn: '',
  },
  {
    id: 'insumos-plantacion',
    nombre: 'Insumos de plantación',
    orden: 4,
    esRespaldo: false,
    creadoEn: '',
  },
  { id: 'otros', nombre: 'Otros', orden: 5, esRespaldo: true, creadoEn: '' },
];

function unico(texto: string, opciones?: { categorias?: Categoria[] }) {
  const resultado = parsearMensaje(texto, opciones);
  expect(resultado.items).toHaveLength(1);
  return { resultado, item: resultado.items[0] };
}

describe('parsearMensaje', () => {
  it('interpreta un gasto simple', () => {
    const { item, resultado } = unico('aceite 45.000');
    expect(item.montoMenor).toBe(4_500_000);
    expect(item.concepto).toBe('aceite');
    expect(resultado.requiereRevision).toBe(false);
  });

  it('separa varios gastos por coma y conjunción', () => {
    const resultado = parsearMensaje(
      'aceite 45.000, filtro 30.000 y bujías 12.500',
    );
    expect(resultado.items.map((item) => item.montoMenor)).toEqual([
      4_500_000, 3_000_000, 1_250_000,
    ]);
    expect(resultado.items.map((item) => item.concepto)).toEqual([
      'aceite',
      'filtro',
      'bujias',
    ]);
    expect(resultado.requiereRevision).toBe(false);
  });

  it('multiplica cantidad por precio unitario', () => {
    const { item } = unico('3 rollos de alambre de púa a 29.000 c/u');
    expect(item.montoMenor).toBe(8_700_000);
    expect(item.cantidad).toBe(3);
    expect(item.unidad).toBe('rollos');
    expect(item.concepto).toContain('alambre');
  });

  it('mantiene el monto total cuando no dice c/u', () => {
    const { item } = unico('2 bultos de urea 120.000');
    expect(item.montoMenor).toBe(12_000_000);
    expect(item.cantidad).toBe(2);
    expect(item.unidad).toBe('bultos');
  });

  it('interpreta un gasto de Otros con cantidad', () => {
    const { item } = unico('2 kilos de arroz por 5 mil pesos');
    expect(item.montoMenor).toBe(500_000);
    expect(item.concepto).toBe('arroz');
    expect(item.cantidad).toBe(2);
    expect(item.categoriaId).toBe('otros');
    expect(item.etiqueta).toBe('arroz');
    expect(item.confianza.categoria).toBe(0.6);
  });

  it('clasifica un insumo sin etiqueta', () => {
    const { item } = unico('aceite 45.000');
    expect(item.categoriaId).toBe('insumos');
    expect(item.etiqueta).toBeNull();
    expect(item.confianza.categoria).toBe(0.95);
  });

  it('prioriza reparación sobre insumo', () => {
    const { item } = unico('cambio de manguera 30.000');
    expect(item.categoriaId).toBe('reparacion-maquinaria');
  });

  it('detecta el equipo al inicio', () => {
    const { item } = unico('tractor aceite 45.000');
    expect(item.concepto).toBe('aceite');
    expect(item.equipo).toBe('tractor');
  });

  it('no toma la fecha como monto', () => {
    const { item } = unico('el 12 de marzo compré alambre 87.500');
    expect(item.montoMenor).toBe(8_750_000);
    expect(item.concepto).toBe('alambre');
  });

  it('exige revisión cuando no hay monto', () => {
    const { item, resultado } = unico('revisar la bomba de agua');
    expect(item.montoMenor).toBeNull();
    expect(resultado.requiereRevision).toBe(true);
  });

  it('une la nota de voz con su monto', () => {
    const { item } = unico(
      'eh... compré aceite para el tractor, cuarenta y cinco mil',
    );
    expect(item.montoMenor).toBe(4_500_000);
    expect(item.concepto).toBe('aceite');
    expect(item.equipo).toBe('tractor');
  });

  it('marca revisión cuando hay dos gastos sin separador', () => {
    const resultado = parsearMensaje('aceite 45.000 filtro 30.000');
    expect(resultado.items.map((item) => item.montoMenor)).toEqual([
      4_500_000, 3_000_000,
    ]);
    expect(resultado.requiereRevision).toBe(true);
  });

  it('crea un segundo gasto sin monto cuando la cláusula no trae monto', () => {
    const resultado = parsearMensaje('aceite 45.000 y filtro');

    expect(resultado.items).toHaveLength(2);
    expect(resultado.items[0].montoMenor).toBe(4_500_000);
    expect(resultado.items[1].montoMenor).toBeNull();
    expect(resultado.items[1].concepto).toContain('filtro');
    expect(resultado.requiereRevision).toBe(true);
  });

  it('sugiere una categoría creada por el usuario', () => {
    const { item } = unico('mercado 80.000', {
      categorias: [
        ...categoriasBase,
        {
          id: 'mercado',
          nombre: 'Mercado',
          orden: 6,
          esRespaldo: false,
          creadoEn: '',
        },
      ],
    });

    expect(item.categoriaId).toBe('mercado');
    expect(item.etiqueta).toBeNull();
  });

  it('usa la cantidad aunque el sustantivo no sea una unidad conocida', () => {
    const { item } = unico('Compré 1231 alfileres a mil pesos');

    // "a mil pesos" es el total; solo se multiplica con "c/u" o "cada uno".
    expect(item.montoMenor).toBe(100_000);
    expect(item.cantidad).toBe(1231);
    expect(item.unidad).toBeNull();
    expect(item.concepto).toBe('alfileres');
    expect(item.etiqueta).toBe('alfileres');
  });

  it('toma "a 29.000" como total si no dice c/u', () => {
    const { item } = unico('3 rollos de alambre de púa a 29.000');

    expect(item.montoMenor).toBe(2_900_000);
    expect(item.cantidad).toBe(3);
    expect(item.unidad).toBe('rollos');
  });

  it('multiplica solo cuando dice c/u', () => {
    const { item } = unico('3 rollos de alambre de púa a 29.000 c/u');

    expect(item.montoMenor).toBe(8_700_000);
    expect(item.cantidad).toBe(3);
  });

  it('no multiplica los galones por el total', () => {
    const { item } = unico('Compré 12 galones de leche a 500 mil');

    expect(item.montoMenor).toBe(50_000_000);
    expect(item.cantidad).toBe(12);
    expect(item.unidad).toBe('galones');
    expect(item.concepto).toBe('leche');
  });
});

describe('mensajes sin intención de gasto', () => {
  it.each([
    'Hola',
    'Buenas tardes',
    'Gracias',
    'ok, listo',
    'Hola, ¿cómo estás?',
    '...',
  ])('no crea gastos para "%s"', (texto) => {
    const resultado = parsearMensaje(texto);

    expect(resultado.items).toEqual([]);
    expect(resultado.requiereRevision).toBe(false);
    expect(resultado.motivos).toEqual([]);
  });

  it('sigue registrando una cosa concreta aunque no traiga monto', () => {
    const { item } = unico('filtro de aceite');

    expect(item.montoMenor).toBeNull();
    expect(item.concepto).toContain('filtro');
  });

  it('no confunde un saludo con un gasto', () => {
    const resultado = parsearMensaje('Hola');

    expect(resultado.items).toHaveLength(0);
  });
});
