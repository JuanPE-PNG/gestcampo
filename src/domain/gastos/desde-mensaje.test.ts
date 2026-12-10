import type { ResultadoParseo } from '@/domain/parser/types';
import type { Mensaje } from '@/domain/types';

import { fechaLocalDe, gastosDesdeParseo } from './desde-mensaje';

const mensaje: Mensaje = {
  id: 'm1',
  deviceId: 'd1',
  creadoEn: '2026-01-15T12:00:00.000Z',
  tipo: 'texto',
  texto: 'aceite para el tractor 45.000, filtro 30.000',
  audioUri: null,
  transcripcion: null,
  estadoParseo: 'pendiente',
};

const resultado: ResultadoParseo = {
  textoOriginal: mensaje.texto,
  items: [
    {
      montoMenor: 4_500_000,
      concepto: 'aceite',
      etiqueta: null,
      categoriaId: 'insumos',
      equipo: 'tractor',
      cantidad: null,
      unidad: null,
      confianza: { monto: 0.92, concepto: 0.85, categoria: 0.95 },
    },
    {
      montoMenor: 3_000_000,
      concepto: 'filtro',
      etiqueta: null,
      categoriaId: 'insumos',
      equipo: null,
      cantidad: 2,
      unidad: 'unidades',
      confianza: { monto: 0.92, concepto: 0.85, categoria: 0.95 },
    },
  ],
  requiereRevision: false,
  motivos: [],
};

describe('gastosDesdeParseo', () => {
  it('convierte cada borrador en un gasto con su mensaje y fecha', () => {
    let secuencia = 0;
    const gastos = gastosDesdeParseo(mensaje, resultado, {
      id: () => `g${++secuencia}`,
      ahora: () => '2026-01-15T12:00:01.000Z',
    });

    expect(gastos).toHaveLength(2);
    expect(gastos.map((gasto) => gasto.id)).toEqual(['g1', 'g2']);
    expect(gastos.every((gasto) => gasto.mensajeId === 'm1')).toBe(true);
    expect(gastos.every((gasto) => gasto.fecha === '2026-01-15')).toBe(true);
    expect(gastos.every((gasto) => gasto.moneda === 'COP')).toBe(true);
    expect(gastos.every((gasto) => gasto.estadoCiclo === 'propuesto')).toBe(true);
    expect(gastos.every((gasto) => gasto.version === 1)).toBe(true);
  });

  it('conserva monto, categoría, equipo, cantidad y confianza', () => {
    const [primero, segundo] = gastosDesdeParseo(mensaje, resultado, {
      id: () => 'g',
      ahora: () => '2026-01-15T12:00:01.000Z',
    });

    expect(primero.montoMenor).toBe(4_500_000);
    expect(primero.categoriaId).toBe('insumos');
    expect(primero.equipo).toBe('tractor');
    expect(primero.confianza.categoria).toBe(0.95);

    expect(segundo.cantidad).toBe(2);
    expect(segundo.unidad).toBe('unidades');
    expect(segundo.etiqueta).toBeNull();
  });

  it('calcula la fecha local del instante', () => {
    expect(fechaLocalDe('2026-01-15T12:00:00.000Z')).toBe('2026-01-15');
  });
});
