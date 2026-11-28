/**
 * Generación del Excel del informe.
 *
 * Es una función pura: recibe el informe y devuelve el archivo en base64.
 * Los montos van como números (no texto) para que se puedan sumar en Excel.
 * El listado incluye una fila de total con fórmula.
 */

import * as XLSX from 'xlsx';

import type { GrupoInforme, Informe } from './informe';

export const HOJAS_EXCEL = [
  'Gastos',
  'Resumen categorías',
  'Resumen días',
  'Equipos',
  'Datos',
] as const;

const ANCHOS_GASTOS = [
  { wch: 12 },
  { wch: 32 },
  { wch: 24 },
  { wch: 16 },
  { wch: 16 },
  { wch: 14 },
  { wch: 10 },
];

function hojaGastos(informe: Informe): XLSX.WorkSheet {
  const filas: (string | number | null)[][] = [
    ['Fecha', 'Concepto', 'Categoría', 'Etiqueta', 'Equipo', 'Monto', 'Estado'],
    ...informe.gastos.map((gasto) => [
      gasto.fecha,
      gasto.concepto,
      gasto.categoriaNombre,
      gasto.etiqueta ?? '',
      gasto.equipo ?? '',
      gasto.montoMenor === null ? null : gasto.montoMenor / 100,
      gasto.estadoCiclo,
    ]),
  ];

  const hoja = XLSX.utils.aoa_to_sheet(filas);

  if (informe.gastos.length > 0) {
    const filaTotal = filas.length + 1;
    const totalPesos =
      informe.gastos.reduce(
        (suma, gasto) => suma + (gasto.montoMenor ?? 0),
        0,
      ) / 100;

    hoja[`A${filaTotal}`] = { t: 's', v: 'Total' };
    hoja[`F${filaTotal}`] = {
      t: 'n',
      f: `SUM(F2:F${filas.length})`,
      v: totalPesos,
    };

    const rango = XLSX.utils.decode_range(hoja['!ref'] ?? 'A1:G1');
    rango.e.r = filaTotal - 1;
    rango.e.c = 6;
    hoja['!ref'] = XLSX.utils.encode_range(rango);
  }

  hoja['!cols'] = ANCHOS_GASTOS;
  return hoja;
}

function hojaCategorias(informe: Informe): XLSX.WorkSheet {
  const filas: (string | number | null)[][] = [
    ['Categoría', 'Gastos', 'Total', '%'],
    ...informe.porCategoria.map((grupo) => [
      grupo.nombre,
      grupo.cantidad,
      grupo.totalMenor / 100,
      informe.totalMenor === 0
        ? 0
        : grupo.totalMenor / informe.totalMenor,
    ]),
  ];

  const hoja = XLSX.utils.aoa_to_sheet(filas);
  hoja['!cols'] = [{ wch: 26 }, { wch: 10 }, { wch: 14 }, { wch: 8 }];

  for (let fila = 2; fila <= informe.porCategoria.length + 1; fila++) {
    const celda = hoja[`D${fila}`];
    if (celda) celda.z = '0%';
  }

  return hoja;
}

function hojaGrupos(
  titulo: string,
  grupos: GrupoInforme[],
): XLSX.WorkSheet {
  const hoja = XLSX.utils.aoa_to_sheet([
    [titulo, 'Gastos', 'Total'],
    ...grupos.map((grupo) => [
      grupo.nombre,
      grupo.cantidad,
      grupo.totalMenor / 100,
    ]),
  ]);

  hoja['!cols'] = [{ wch: 22 }, { wch: 10 }, { wch: 14 }];
  return hoja;
}

function hojaDatos(informe: Informe): XLSX.WorkSheet {
  const hoja = XLSX.utils.aoa_to_sheet([
    ['Campo', 'Valor'],
    ['Tipo de informe', informe.tipo],
    ['Desde', informe.desde],
    ['Hasta', informe.hasta],
    ['Generado', informe.generadoEn],
    ['Hash', informe.hash],
    ['Total', informe.totalMenor / 100],
    ['Gastos', informe.cantidadGastos],
    ['Anulados', informe.cantidadAnulados],
    ['Sin monto', informe.calidad.sinMonto],
    ['Sin categoría', informe.calidad.sinCategoria],
    ['Sin revisar', informe.calidad.sinRevisar],
  ]);

  hoja['!cols'] = [{ wch: 18 }, { wch: 42 }];
  return hoja;
}

export function generarBase64Excel(informe: Informe): string {
  const libro = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(libro, hojaGastos(informe), 'Gastos');
  XLSX.utils.book_append_sheet(
    libro,
    hojaCategorias(informe),
    'Resumen categorías',
  );
  XLSX.utils.book_append_sheet(
    libro,
    hojaGrupos('Día', informe.porDia),
    'Resumen días',
  );
  XLSX.utils.book_append_sheet(
    libro,
    hojaGrupos('Equipo', informe.porEquipo),
    'Equipos',
  );
  XLSX.utils.book_append_sheet(libro, hojaDatos(informe), 'Datos');

  return XLSX.write(libro, {
    type: 'base64',
    bookType: 'xlsx',
  }) as string;
}

export function nombreArchivoExcel(informe: Informe): string {
  return `gestcampo_${informe.desde}_${informe.hasta}.xlsx`;
}
