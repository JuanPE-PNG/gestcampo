import * as XLSX from 'xlsx';

import type { Categoria, Gasto } from '@/domain/types';

import { HOJAS_EXCEL, generarBase64Excel } from './excel';
import { construirInforme } from './informe';

const categorias: Categoria[] = [
  {
    id: 'insumos',
    nombre: 'Insumos',
    orden: 1,
    esRespaldo: false,
    creadoEn: '',
  },
];

function gasto(parcial: Partial<Gasto> & { id: string }): Gasto {
  return {
    mensajeId: 'm1',
    fecha: '2026-11-28',
    creadoEn: '2026-11-28T12:00:00.000Z',
    actualizadoEn: '2026-11-28T12:00:00.000Z',
    montoMenor: 4_500_000,
    moneda: 'COP',
    concepto: 'aceite',
    categoriaId: 'insumos',
    etiqueta: null,
    equipo: 'tractor',
    cantidad: null,
    unidad: null,
    nota: null,
    confianza: { monto: 0.9, concepto: 0.9, categoria: 0.9 },
    estadoCiclo: 'revisado',
    estadoSync: 'local',
    version: 1,
    ...parcial,
  };
}

const informe = construirInforme({
  tipo: 'mensual',
  desde: '2026-11-01',
  hasta: '2026-11-30',
  generadoEn: '2026-11-29T12:00:00.000Z',
  categorias,
  gastos: [
    gasto({ id: 'g1' }),
    gasto({ id: 'g2', concepto: 'filtro', montoMenor: null }),
  ],
});

function leer(informeLeido = informe) {
  const base64 = generarBase64Excel(informeLeido);
  return XLSX.read(base64, { type: 'base64' });
}

describe('generarBase64Excel', () => {
  it('arma las cinco hojas esperadas', () => {
    const libro = leer();
    expect(libro.SheetNames).toEqual([...HOJAS_EXCEL]);
  });

  it('exporta los gastos con montos numéricos y fila de total', () => {
    const libro = leer();
    const filas = XLSX.utils.sheet_to_json<unknown[]>(
      libro.Sheets['Gastos'],
      { header: 1 },
    );

    expect(filas[0]).toEqual([
      'Fecha',
      'Concepto',
      'Categoría',
      'Etiqueta',
      'Equipo',
      'Monto',
      'Estado',
    ]);
    expect(filas[1]).toEqual([
      '2026-11-28',
      'aceite',
      'Insumos',
      '',
      'tractor',
      45000,
      'revisado',
    ]);
    expect(filas[3][0]).toBe('Total');

    const hoja = libro.Sheets['Gastos'];
    expect(hoja['F4']?.f).toBe('SUM(F2:F3)');
  });

  it('incluye el resumen por categoría y los datos del informe', () => {
    const libro = leer();
    const categoriasFilas = XLSX.utils.sheet_to_json<unknown[]>(
      libro.Sheets['Resumen categorías'],
      { header: 1 },
    );
    expect(categoriasFilas[1][0]).toBe('Insumos');
    expect(categoriasFilas[1][2]).toBe(45000);

    const datosFilas = XLSX.utils.sheet_to_json<unknown[]>(
      libro.Sheets['Datos'],
      { header: 1 },
    );
    const valores = Object.fromEntries(
      datosFilas.slice(1).map((fila) => [fila[0], fila[1]]),
    );
    expect(valores.Hash).toBe(informe.hash);
    expect(valores.Gastos).toBe(2);
  });

  it('funciona con un informe sin gastos', () => {
    const vacio = construirInforme({
      tipo: 'diario',
      desde: '2026-11-28',
      hasta: '2026-11-28',
      generadoEn: '2026-11-29T12:00:00.000Z',
      categorias,
      gastos: [],
    });

    const libro = leer(vacio);
    const filas = XLSX.utils.sheet_to_json<unknown[]>(
      libro.Sheets['Gastos'],
      { header: 1 },
    );

    expect(filas).toHaveLength(1);
    expect(filas[0][0]).toBe('Fecha');
  });
});
