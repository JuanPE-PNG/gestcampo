/**
 * Generación del Excel del informe.
 *
 * Es una función pura: recibe el informe y devuelve el archivo en base64.
 * Los montos van como números (no texto) para que se puedan sumar en Excel.
 * El detalle incluye cantidad, precio unitario y total, con fila de total y
 * filtros en el encabezado.
 */

import * as XLSX from 'xlsx';

import { MONEDA } from '@/config';
import { formatearFechaLarga } from '@/domain/fechas';
import { precioUnitarioMenor } from '@/domain/money';

import type { GrupoInforme, Informe } from './informe';
import type { TipoPeriodo } from './periodo';

export const HOJAS_EXCEL = [
  'Portada',
  'Gastos',
  'Resumen categorías',
  'Resumen días',
  'Equipos',
  'Datos',
] as const;

const TITULOS: Record<TipoPeriodo, string> = {
  diario: 'diario',
  semanal: 'semanal',
  mensual: 'mensual',
  anual: 'anual',
  personalizado: 'del período',
};

const ANCHOS_GASTOS = [
  { wch: 12 }, // Fecha
  { wch: 34 }, // Concepto
  { wch: 24 }, // Categoría
  { wch: 16 }, // Etiqueta
  { wch: 14 }, // Equipo
  { wch: 10 }, // Cantidad
  { wch: 12 }, // Unidad
  { wch: 15 }, // P. unitario
  { wch: 15 }, // Monto
  { wch: 12 }, // Estado
];

function rangoDe(informe: Informe): string {
  if (informe.desde === informe.hasta) {
    return formatearFechaLarga(informe.desde);
  }
  return `${formatearFechaLarga(informe.desde)} al ${formatearFechaLarga(informe.hasta)}`;
}

function fechaHora(iso: string): string {
  const fecha = new Date(iso);
  const dia = String(fecha.getDate()).padStart(2, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const anio = fecha.getFullYear();
  const hora = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${anio} ${hora}:${minutos}`;
}

function promedio(informe: Informe): number {
  if (informe.cantidadGastos === 0) return 0;
  return Math.round(informe.totalMenor / informe.cantidadGastos);
}

/** Aplica un formato numérico a una columna, desde la fila 2. */
function formatoColumna(
  hoja: XLSX.WorkSheet,
  columna: string,
  filas: number,
  formato: string,
): void {
  for (let fila = 2; fila <= filas; fila++) {
    const celda = hoja[`${columna}${fila}`];
    if (celda) celda.z = formato;
  }
}

function hojaPortada(informe: Informe): XLSX.WorkSheet {
  const filas: (string | number)[][] = [
    ['GestCampo'],
    [`Informe ${TITULOS[informe.tipo]}`],
    [],
    ['Período', rangoDe(informe)],
    ['Generado', fechaHora(informe.generadoEn)],
    [],
    ['Total', informe.totalMenor / 100],
    ['Gastos', informe.cantidadGastos],
    ['Promedio por gasto', promedio(informe) / 100],
    ['Anulados', informe.cantidadAnulados],
    [],
    ['Cómo leer este archivo'],
    ['Gastos', 'Detalle con cantidad, precio unitario y total.'],
    ['Resumen categorías', 'Totales y porcentaje por categoría.'],
    ['Resumen días', 'Totales por día.'],
    ['Equipos', 'Totales por equipo.'],
    ['Datos', 'Período, hash y calidad del dato.'],
  ];

  const hoja = XLSX.utils.aoa_to_sheet(filas);

  hoja['!cols'] = [{ wch: 22 }, { wch: 64 }];
  hoja['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 1 } },
    { s: { r: 11, c: 0 }, e: { r: 11, c: 1 } },
  ];

  for (const fila of [7, 9]) {
    const celda = hoja[`B${fila}`];
    if (celda) celda.z = '#,##0.00';
  }

  return hoja;
}

function hojaGastos(informe: Informe): XLSX.WorkSheet {
  const filas: (string | number | null)[][] = [
    [
      'Fecha',
      'Concepto',
      'Categoría',
      'Etiqueta',
      'Equipo',
      'Cantidad',
      'Unidad',
      'P. unitario',
      'Monto',
      'Estado',
    ],
    ...informe.gastos.map((gasto) => {
      const unitario = precioUnitarioMenor(gasto.montoMenor, gasto.cantidad);

      return [
        gasto.fecha,
        gasto.concepto,
        gasto.categoriaNombre,
        gasto.etiqueta ?? '',
        gasto.equipo ?? '',
        gasto.cantidad,
        gasto.unidad ?? '',
        unitario === null ? null : unitario / 100,
        gasto.montoMenor === null ? null : gasto.montoMenor / 100,
        gasto.estadoCiclo,
      ];
    }),
  ];

  const hoja = XLSX.utils.aoa_to_sheet(filas);
  const ultimaFila = filas.length;

  hoja['!cols'] = ANCHOS_GASTOS;
  hoja['!autofilter'] = { ref: 'A1:J1' };
  formatoColumna(hoja, 'F', ultimaFila, '0.##');
  formatoColumna(hoja, 'H', ultimaFila, '#,##0.00');
  formatoColumna(hoja, 'I', ultimaFila, '#,##0.00');

  if (informe.gastos.length > 0) {
    const filaTotal = ultimaFila + 1;
    const totalPesos = informe.totalMenor / 100;

    hoja[`A${filaTotal}`] = { t: 's', v: 'Total' };
    hoja[`I${filaTotal}`] = {
      t: 'n',
      f: `SUM(I2:I${ultimaFila})`,
      v: totalPesos,
      z: '#,##0.00',
    };

    const rango = XLSX.utils.decode_range(hoja['!ref'] ?? 'A1:J1');
    rango.e.r = filaTotal - 1;
    rango.e.c = 9;
    hoja['!ref'] = XLSX.utils.encode_range(rango);
  }

  return hoja;
}

function hojaCategorias(informe: Informe): XLSX.WorkSheet {
  const filas: (string | number)[][] = [
    ['Categoría', 'Gastos', 'Total', '%'],
    ...informe.porCategoria.map((grupo) => [
      grupo.nombre,
      grupo.cantidad,
      grupo.totalMenor / 100,
      informe.totalMenor === 0 ? 0 : grupo.totalMenor / informe.totalMenor,
    ]),
  ];

  const hoja = XLSX.utils.aoa_to_sheet(filas);
  const ultimaFila = filas.length;

  hoja['!cols'] = [{ wch: 28 }, { wch: 10 }, { wch: 16 }, { wch: 9 }];
  formatoColumna(hoja, 'C', ultimaFila, '#,##0.00');
  formatoColumna(hoja, 'D', ultimaFila, '0.0%');

  if (informe.porCategoria.length > 0) {
    const filaTotal = ultimaFila + 1;
    hoja[`A${filaTotal}`] = { t: 's', v: 'Total' };
    hoja[`B${filaTotal}`] = { t: 'n', f: `SUM(B2:B${ultimaFila})` };
    hoja[`C${filaTotal}`] = {
      t: 'n',
      f: `SUM(C2:C${ultimaFila})`,
      z: '#,##0.00',
    };

    const rango = XLSX.utils.decode_range(hoja['!ref'] ?? 'A1:D1');
    rango.e.r = filaTotal - 1;
    hoja['!ref'] = XLSX.utils.encode_range(rango);
  }

  return hoja;
}

function hojaGrupos(
  titulo: string,
  grupos: GrupoInforme[],
): XLSX.WorkSheet {
  const filas: (string | number)[][] = [
    [titulo, 'Gastos', 'Total'],
    ...grupos.map((grupo) => [
      grupo.nombre,
      grupo.cantidad,
      grupo.totalMenor / 100,
    ]),
  ];

  const hoja = XLSX.utils.aoa_to_sheet(filas);
  const ultimaFila = filas.length;

  hoja['!cols'] = [{ wch: 24 }, { wch: 10 }, { wch: 16 }];
  formatoColumna(hoja, 'C', ultimaFila, '#,##0.00');

  if (grupos.length > 0) {
    const filaTotal = ultimaFila + 1;
    hoja[`A${filaTotal}`] = { t: 's', v: 'Total' };
    hoja[`B${filaTotal}`] = { t: 'n', f: `SUM(B2:B${ultimaFila})` };
    hoja[`C${filaTotal}`] = {
      t: 'n',
      f: `SUM(C2:C${ultimaFila})`,
      z: '#,##0.00',
    };

    const rango = XLSX.utils.decode_range(hoja['!ref'] ?? 'A1:C1');
    rango.e.r = filaTotal - 1;
    hoja['!ref'] = XLSX.utils.encode_range(rango);
  }

  return hoja;
}

function hojaDatos(informe: Informe): XLSX.WorkSheet {
  const filas: (string | number)[][] = [
    ['Campo', 'Valor'],
    ['Tipo de informe', informe.tipo],
    ['Desde', informe.desde],
    ['Hasta', informe.hasta],
    ['Generado', fechaHora(informe.generadoEn)],
    ['Moneda', MONEDA],
    ['Hash', informe.hash],
    ['Total', informe.totalMenor / 100],
    ['Gastos', informe.cantidadGastos],
    ['Promedio por gasto', promedio(informe) / 100],
    ['Anulados', informe.cantidadAnulados],
    ['Sin monto', informe.calidad.sinMonto],
    ['Sin categoría', informe.calidad.sinCategoria],
    ['Sin revisar', informe.calidad.sinRevisar],
  ];

  const hoja = XLSX.utils.aoa_to_sheet(filas);
  hoja['!cols'] = [{ wch: 20 }, { wch: 44 }];

  for (const fila of [8, 10]) {
    const celda = hoja[`B${fila}`];
    if (celda) celda.z = '#,##0.00';
  }

  return hoja;
}

export function generarBase64Excel(informe: Informe): string {
  const libro = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(libro, hojaPortada(informe), 'Portada');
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
