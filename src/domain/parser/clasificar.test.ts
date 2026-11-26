import { clasificarConcepto } from './clasificar';
import type { Categoria } from '@/domain/types';

const categoriasDePrueba: Categoria[] = [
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
  { id: 'mercado', nombre: 'Mercado', orden: 6, esRespaldo: false, creadoEn: '' },
];

const casos: [string, string, number][] = [
  ['aceite', 'insumos', 0.95],
  ['filtro de aceite', 'insumos', 0.95],
  ['tornillos', 'insumos', 0.95],
  ['reparacion de bomba', 'reparacion-maquinaria', 0.95],
  ['cambio de manguera', 'reparacion-maquinaria', 0.95],
  ['soldadura tractor', 'reparacion-maquinaria', 0.95],
  ['repuestos', 'reparacion-maquinaria', 0.95],
  ['rep bomba agua', 'reparacion-maquinaria', 0.95],
  ['alambre de pua', 'insumos-plantacion', 0.95],
  ['abono', 'insumos-plantacion', 0.95],
  ['cal', 'insumos-plantacion', 0.95],
  ['arroz', 'otros', 0.6],
  ['mercado', 'otros', 0.6],
  ['veneno para ratas', 'otros', 0.6],
];

describe('clasificarConcepto', () => {
  it.each(casos)('%s → %s', (concepto, categoria, confianza) => {
    const resultado = clasificarConcepto(concepto);
    expect(resultado.categoriaId).toBe(categoria);
    expect(resultado.confianza).toBe(confianza);

    if (categoria === 'otros') {
      expect(resultado.etiqueta).toBe(concepto);
    } else {
      expect(resultado.etiqueta).toBeNull();
    }
  });

  it('no inventa etiqueta si el concepto está vacío', () => {
    const resultado = clasificarConcepto('');
    expect(resultado.categoriaId).toBe('otros');
    expect(resultado.etiqueta).toBeNull();
  });

  it('prefiere una categoría del usuario si su nombre aparece en el concepto', () => {
    const resultado = clasificarConcepto('mercado', categoriasDePrueba);
    expect(resultado.categoriaId).toBe('mercado');
    expect(resultado.etiqueta).toBeNull();
  });

  it('usa el respaldo de las categorías recibidas', () => {
    const resultado = clasificarConcepto('cosas raras', categoriasDePrueba);
    expect(resultado.categoriaId).toBe('otros');
    expect(resultado.etiqueta).toBe('cosas raras');
  });

  it('no sugiere una categoría fija que ya no existe', () => {
    const sinInsumos = categoriasDePrueba.filter(
      (categoria) => categoria.id !== 'insumos',
    );
    expect(clasificarConcepto('aceite', sinInsumos).categoriaId).toBe('otros');
  });
});
