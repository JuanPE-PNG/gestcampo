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

function filasDe(libro: XLSX.WorkBook, hoja: string): unknown[][] {
  return XLSX.utils.sheet_to_json<unknown[]>(libro.Sheets[hoja], {
    header: 1,
  });
}

describe('generarBase64Excel', () => {
  it('arma las seis hojas esperadas, con portada', () => {
    const libro = leer();

    expect(libro.SheetNames).toEqual([...HOJAS_EXCEL]);
    expect(libro.SheetNames[0]).toBe('Portada');
  });

  it('la portada resume el período y el total', () => {
    const filas = filasDe(leer(), 'Portada');

    expect(filas[0][0]).toBe('GestCampo');
    expect(filas[6][0]).toBe('Total');
    expect(filas[6][1]).toBe(45000);
  });

  it('exporta los gastos con cantidad, precio unitario y total', () => {
    const libro = leer();
    const filas = filasDe(libro, 'Gastos');

    expect(filas[0]).toEqual([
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
    ]);
    expect(filas[1][0]).toBe('2026-11-28');
    expect(filas[1][1]).toBe('aceite');
    expect(filas[1][4]).toBe('tractor');
    expect(filas[1][8]).toBe(45000);
    expect(filas[1][9]).toBe('revisado');
    expect(filas[3][0]).toBe('Total');

    const hoja = libro.Sheets['Gastos'];
    expect(hoja['I4']?.f).toBe('SUM(I2:I3)');
  });

  it('calcula el precio unitario de una compra por cantidad', () => {
    const conCantidad = construirInforme({
      tipo: 'diario',
      desde: '2026-11-28',
      hasta: '2026-11-28',
      generadoEn: '2026-11-29T12:00:00.000Z',
      categorias,
      gastos: [
        gasto({
          id: 'g3',
          concepto: 'tuercas',
          montoMenor: 1_200_000,
          cantidad: 12,
          unidad: 'unidades',
        }),
      ],
    });

    const filas = filasDe(leer(conCantidad), 'Gastos');

    expect(filas[1][5]).toBe(12);
    expect(filas[1][7]).toBe(1000);
    expect(filas[1][8]).toBe(12000);
  });

  it('incluye el resumen por categoría y los datos del informe', () => {
    const libro = leer();
    const categoriasFilas = filasDe(libro, 'Resumen categorías');

    expect(categoriasFilas[1][0]).toBe('Insumos');
    expect(categoriasFilas[1][2]).toBe(45000);
    expect(categoriasFilas[2][0]).toBe('Total');

    const datosFilas = filasDe(libro, 'Datos');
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

    const filas = filasDe(leer(vacio), 'Gastos');

    expect(filas).toHaveLength(1);
    expect(filas[0][0]).toBe('Fecha');
  });
});
