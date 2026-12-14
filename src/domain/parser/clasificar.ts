/**
 * Clasificación de conceptos en categorías (F1, sesión 5).
 *
 * En la app real las categorías las crea el usuario. Aquí se usan las cinco
 * fijas del spike y un conjunto de palabras clave.
 *
 * Reglas:
 * - Se evalúa por prioridad: una reparación gana sobre un insumo, aunque el
 *   texto mencione ambos ("cambio de manguera" es reparación, no insumo).
 * - Si ninguna palabra clave coincide, el gasto va a "otros" y se guarda una
 *   etiqueta con el nombre exacto del gasto.
 * - La confianza es alta cuando hay coincidencia y baja cuando es el respaldo.
 */

import type { Categoria } from '@/domain/types';

import type { CategoriaPruebaId } from './categorias-prueba';
import { CATEGORIA_OTROS } from './categorias-prueba';

type Regla = {
  categoria: CategoriaPruebaId;
  palabras: string[];
};

/** El orden es la prioridad: primero reparaciones, después insumos. */
const REGLAS: Regla[] = [
  {
    categoria: 'reparacion-maquinaria',
    palabras: [
      'reparacion',
      'reparar',
      'soldadura',
      'ajuste',
      'cambio',
      'arreglo',
      'motor',
      'repuesto',
      'repuestos',
    ],
  },
  {
    categoria: 'reparacion-instrumental',
    palabras: ['instrumental', 'instrumento', 'calibracion', 'valvula'],
  },
  {
    categoria: 'insumos-plantacion',
    palabras: [
      'abono',
      'urea',
      'alambre',
      'semilla',
      'herbicida',
      'fertilizante',
      'gallinaza',
      'poste',
      'postes',
      'cal',
      'foliar',
    ],
  },
  {
    categoria: 'insumos',
    palabras: [
      'aceite',
      'filtro',
      'bujia',
      'bujias',
      'grasa',
      'correa',
      'manguera',
      'tornillo',
      'tornillos',
      'cinta',
      'llave',
      'combustible',
    ],
  },
];

/** Abreviaturas frecuentes en el campo. */
const EQUIVALENCIAS: Record<string, string> = {
  rep: 'reparacion',
  repa: 'reparacion',
  repar: 'reparacion',
  mant: 'reparacion',
};

export type SugerenciaCategoria = {
  categoriaId: string;
  /** Solo para "otros": nombre exacto del gasto. */
  etiqueta: string | null;
  confianza: number;
};

function sinTilde(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function clasificarConcepto(
  concepto: string,
  categorias?: Categoria[],
): SugerenciaCategoria {
  const normalizado = sinTilde(concepto.trim());
  const palabras = new Set(
    normalizado
      .split(/\s+/)
      .filter(Boolean)
      .map((palabra) => EQUIVALENCIAS[palabra] ?? palabra),
  );

  // Primero, las categorías creadas por el usuario: si el nombre de la
  // categoría aparece en el concepto, esa intención manda.
  if (categorias) {
    for (const categoria of categorias) {
      if (categoria.esRespaldo) continue;
      const palabrasNombre = sinTilde(categoria.nombre)
        .split(/\s+/)
        .filter((palabra) => palabra.length > 2);

      if (palabrasNombre.some((palabra) => palabras.has(palabra))) {
        return {
          categoriaId: categoria.id,
          etiqueta: null,
          confianza: 0.85,
        };
      }
    }
  }

  for (const regla of REGLAS) {
    if (categorias && !categorias.some((c) => c.id === regla.categoria)) {
      continue;
    }

    const coincide = regla.palabras.some((palabra) => palabras.has(palabra));
    if (coincide) {
      return { categoriaId: regla.categoria, etiqueta: null, confianza: 0.95 };
    }
  }

  const respaldo = categorias?.find((categoria) => categoria.esRespaldo);

  return {
    categoriaId: respaldo?.id ?? CATEGORIA_OTROS,
    etiqueta: normalizado || null,
    confianza: 0.6,
  };
}
