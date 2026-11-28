import type { Categoria, Gasto } from '@/domain/types';

import { construirInforme } from './informe';

const categorias: Categoria[] = [
  {
    id: 'insumos',
    nombre: 'Insumos',
    orden: 1,
    esRespaldo: false,
    creadoEn: '',
  },
  {
    id: 'reparacion-maquinaria',
    nombre: 'Reparación de maquinaria',
    orden: 2,
    esRespaldo: false,
    creadoEn: '',
  },
  { id: 'otros', nombre: 'Otros', orden: 5, esRespaldo: true, creadoEn: '' },
];

function gasto(
  parcial: Partial<Gasto> & { id: string; fecha: string },
): Gasto {
  return {
    mensajeId: 'm1',
    creadoEn: `${parcial.fecha}T12:00:00.000Z`,
    actualizadoEn: `${parcial.fecha}T12:00:00.000Z`,
    montoMenor: 1_000_000,
    moneda: 'COP',
    concepto: 'aceite',
    categoriaId: 'insumos',
    etiqueta: null,
    equipo: null,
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

const gastos: Gasto[] = [
  gasto({
    id: 'g1',
    fecha: '2026-11-28',
    montoMenor: 4_500_000,
    equipo: 'tractor',
    estadoCiclo: 'propuesto',
  }),
  gasto({
    id: 'g2',
    fecha: '2026-11-28',
    montoMenor: 3_000_000,
  }),
  gasto({
    id: 'g3',
    fecha: '2026-11-28',
    montoMenor: 6_000_000,
    categoriaId: 'otros',
    etiqueta: 'mercado',
    estadoCiclo: 'anulado',
  }),
  gasto({
    id: 'g4',
    fecha: '2026-11-29',
    montoMenor: null,
    categoriaId: null,
    concepto: 'filtro',
    estadoCiclo: 'propuesto',
  }),
  gasto({
    id: 'g5',
    fecha: '2026-11-29',
    montoMenor: 2_000_000,
    categoriaId: 'reparacion-maquinaria',
    equipo: 'tractor',
  }),
  gasto({
    id: 'g6',
    fecha: '2026-11-27',
    montoMenor: 9_000_000,
  }),
];

const generadoEn = '2026-11-29T12:00:00.000Z';

describe('construirInforme', () => {
  it('resume un día sin contar anulados ni gastos de otras fechas', () => {
    const informe = construirInforme({
      tipo: 'diario',
      desde: '2026-11-28',
      hasta: '2026-11-28',
      generadoEn,
      gastos,
      categorias,
    });

    expect(informe.totalMenor).toBe(7_500_000);
    expect(informe.cantidadGastos).toBe(2);
    expect(informe.cantidadAnulados).toBe(1);
    expect(informe.porCategoria).toEqual([
      {
        clave: 'insumos',
        nombre: 'Insumos',
        totalMenor: 7_500_000,
        cantidad: 2,
      },
    ]);
    expect(informe.porEquipo).toEqual([
      {
        clave: 'tractor',
        nombre: 'tractor',
        totalMenor: 4_500_000,
        cantidad: 1,
      },
    ]);
    expect(informe.calidad).toEqual({
      sinCategoria: 0,
      sinMonto: 0,
      sinRevisar: 1,
    });
    expect(informe.gastos.map((item) => item.id)).toEqual(['g1', 'g2']);
  });

  it('suma un rango y reporta la calidad del dato', () => {
    const informe = construirInforme({
      tipo: 'personalizado',
      desde: '2026-11-28',
      hasta: '2026-11-29',
      generadoEn,
      gastos,
      categorias,
    });

    expect(informe.totalMenor).toBe(9_500_000);
    expect(informe.cantidadGastos).toBe(4);
    expect(informe.cantidadAnulados).toBe(1);
    expect(informe.calidad).toEqual({
      sinCategoria: 1,
      sinMonto: 1,
      sinRevisar: 2,
    });
    expect(informe.porDia.map((dia) => dia.clave)).toEqual([
      '2026-11-28',
      '2026-11-29',
    ]);
    expect(informe.porEquipo[0]).toEqual({
      clave: 'tractor',
      nombre: 'tractor',
      totalMenor: 6_500_000,
      cantidad: 2,
    });
  });

  it('el hash es estable para los mismos datos y cambia con otros', () => {
    const base = {
      tipo: 'diario' as const,
      desde: '2026-11-28',
      hasta: '2026-11-28',
      generadoEn,
      gastos,
      categorias,
    };

    const primero = construirInforme(base);
    const segundo = construirInforme(base);

    expect(primero.hash).toBe(segundo.hash);
    expect(primero.hash).toMatch(/^[0-9a-f]{8}$/);

    const otro = construirInforme({
      ...base,
      gastos: gastos.map((item) =>
        item.id === 'g1' ? { ...item, montoMenor: 5_000_000 } : item,
      ),
    });

    expect(otro.hash).not.toBe(primero.hash);
  });
});
