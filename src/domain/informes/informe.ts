/**
 * Modelo único de informe.
 *
 * De aquí salen el PDF y el Excel: no se calculan por separado. La regla es
 * que el total en pantalla, en el PDF y en el Excel sea exactamente el mismo.
 *
 * Los gastos anulados no suman ni aparecen en el listado, pero se cuentan
 * aparte para que el informe no oculte nada.
 */

import type {
  Categoria,
  EstadoCiclo,
  FechaLocal,
  Gasto,
  InstanteISO,
} from '@/domain/types';

import type { TipoPeriodo } from './periodo';

export type GrupoInforme = {
  clave: string;
  nombre: string;
  totalMenor: number;
  cantidad: number;
};

export type GastoInforme = {
  id: string;
  fecha: FechaLocal;
  creadoEn: InstanteISO;
  concepto: string;
  montoMenor: number | null;
  /** Unidades compradas, cuando el mensaje las menciona. */
  cantidad: number | null;
  unidad: string | null;
  categoriaNombre: string;
  etiqueta: string | null;
  equipo: string | null;
  estadoCiclo: EstadoCiclo;
};

export type CalidadInforme = {
  sinCategoria: number;
  sinMonto: number;
  sinRevisar: number;
};

export type Informe = {
  tipo: TipoPeriodo;
  desde: FechaLocal;
  hasta: FechaLocal;
  generadoEn: InstanteISO;
  totalMenor: number;
  cantidadGastos: number;
  cantidadAnulados: number;
  porCategoria: GrupoInforme[];
  porEquipo: GrupoInforme[];
  porDia: GrupoInforme[];
  gastos: GastoInforme[];
  calidad: CalidadInforme;
  hash: string;
};

type EntradaInforme = {
  tipo: TipoPeriodo;
  desde: FechaLocal;
  hasta: FechaLocal;
  generadoEn: InstanteISO;
  gastos: Gasto[];
  categorias: Categoria[];
};

function nombreCategoria(
  gasto: Gasto,
  nombres: Map<string, string>,
): string {
  if (!gasto.categoriaId) return 'Sin categoría';
  return nombres.get(gasto.categoriaId) ?? 'Sin categoría';
}

function agrupar(
  gastos: Gasto[],
  obtenerClave: (gasto: Gasto) => string,
  obtenerNombre: (gasto: Gasto) => string,
): GrupoInforme[] {
  const mapa = new Map<string, GrupoInforme>();

  for (const gasto of gastos) {
    const clave = obtenerClave(gasto);
    const actual = mapa.get(clave) ?? {
      clave,
      nombre: obtenerNombre(gasto),
      totalMenor: 0,
      cantidad: 0,
    };

    actual.totalMenor += gasto.montoMenor ?? 0;
    actual.cantidad += 1;
    mapa.set(clave, actual);
  }

  return Array.from(mapa.values());
}

export function hashInforme(informe: Omit<Informe, 'hash'>): string {
  const texto = JSON.stringify({
    tipo: informe.tipo,
    desde: informe.desde,
    hasta: informe.hasta,
    totalMenor: informe.totalMenor,
    cantidadGastos: informe.cantidadGastos,
    porCategoria: informe.porCategoria,
    porEquipo: informe.porEquipo,
    porDia: informe.porDia,
    gastos: informe.gastos.map((gasto) => [
      gasto.id,
      gasto.fecha,
      gasto.montoMenor,
      gasto.concepto,
      gasto.cantidad,
      gasto.unidad,
    ]),
  });

  let hash = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function construirInforme(entrada: EntradaInforme): Informe {
  const nombres = new Map(
    entrada.categorias.map((categoria) => [categoria.id, categoria.nombre]),
  );

  const enRango = entrada.gastos.filter(
    (gasto) => gasto.fecha >= entrada.desde && gasto.fecha <= entrada.hasta,
  );
  const activos = enRango.filter(
    (gasto) => gasto.estadoCiclo !== 'anulado',
  );
  const anulados = enRango.filter(
    (gasto) => gasto.estadoCiclo === 'anulado',
  );

  const porCategoria = agrupar(
    activos,
    (gasto) => gasto.categoriaId ?? 'sin-categoria',
    (gasto) => nombreCategoria(gasto, nombres),
  ).sort((a, b) => b.totalMenor - a.totalMenor);

  const porEquipo = agrupar(
    activos.filter((gasto) => gasto.equipo),
    (gasto) => gasto.equipo ?? '',
    (gasto) => gasto.equipo ?? '',
  ).sort((a, b) => b.totalMenor - a.totalMenor);

  const porDia = agrupar(
    activos,
    (gasto) => gasto.fecha,
    (gasto) => gasto.fecha,
  ).sort((a, b) => a.clave.localeCompare(b.clave));

  const gastos = activos
    .slice()
    .sort((a, b) =>
      a.fecha === b.fecha
        ? a.creadoEn.localeCompare(b.creadoEn)
        : a.fecha.localeCompare(b.fecha),
    )
    .map<GastoInforme>((gasto) => ({
      id: gasto.id,
      fecha: gasto.fecha,
      creadoEn: gasto.creadoEn,
      concepto: gasto.concepto,
      montoMenor: gasto.montoMenor,
      cantidad: gasto.cantidad,
      unidad: gasto.unidad,
      categoriaNombre: nombreCategoria(gasto, nombres),
      etiqueta: gasto.etiqueta,
      equipo: gasto.equipo,
      estadoCiclo: gasto.estadoCiclo,
    }));

  const calidad: CalidadInforme = {
    sinCategoria: activos.filter((gasto) => gasto.categoriaId === null).length,
    sinMonto: activos.filter((gasto) => gasto.montoMenor === null).length,
    sinRevisar: activos.filter((gasto) => gasto.estadoCiclo === 'propuesto')
      .length,
  };

  const sinHash: Omit<Informe, 'hash'> = {
    tipo: entrada.tipo,
    desde: entrada.desde,
    hasta: entrada.hasta,
    generadoEn: entrada.generadoEn,
    totalMenor: activos.reduce(
      (suma, gasto) => suma + (gasto.montoMenor ?? 0),
      0,
    ),
    cantidadGastos: activos.length,
    cantidadAnulados: anulados.length,
    porCategoria,
    porEquipo,
    porDia,
    gastos,
    calidad,
  };

  return { ...sinHash, hash: hashInforme(sinHash) };
}
