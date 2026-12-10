import type { Gasto, Mensaje } from '@/domain/types';

import { crearBaseDePrueba } from './__tests__/base-sqlite';
import { listarResumenesDeDias } from './dias-repositorio';
import { insertarGastos } from './gastos-repositorio';
import { insertarMensaje } from './mensajes-repositorio';
import { migrar } from './migraciones';

function mensaje(id: string, creadoEn: string): Mensaje {
  return {
    id,
    deviceId: 'd1',
    creadoEn,
    tipo: 'texto',
    texto: 'gasto de prueba',
    audioUri: null,
    transcripcion: null,
    estadoParseo: 'interpretado',
  };
}

function gasto(
  parcial: Partial<Gasto> & { id: string; mensajeId: string; fecha: string },
): Gasto {
  return {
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
    estadoCiclo: 'propuesto',
    estadoSync: 'local',
    version: 1,
    ...parcial,
  };
}

describe('resumen de días', () => {
  it('agrupa por fecha, suma sin anulados y cuenta pendientes', async () => {
    const db = crearBaseDePrueba();
    await migrar(db);

    await insertarMensaje(db, mensaje('m1', '2026-01-10T12:00:00.000Z'));
    await insertarMensaje(db, mensaje('m2', '2026-01-10T13:00:00.000Z'));
    await insertarMensaje(db, mensaje('m3', '2026-01-11T12:00:00.000Z'));

    await insertarGastos(db, [
      gasto({
        id: 'g1',
        mensajeId: 'm1',
        fecha: '2026-01-10',
        montoMenor: 4_500_000,
        estadoCiclo: 'propuesto',
      }),
      gasto({
        id: 'g2',
        mensajeId: 'm1',
        fecha: '2026-01-10',
        montoMenor: 3_000_000,
        estadoCiclo: 'revisado',
      }),
      gasto({
        id: 'g3',
        mensajeId: 'm2',
        fecha: '2026-01-10',
        montoMenor: 6_000_000,
        categoriaId: 'otros',
        etiqueta: 'mercado',
        estadoCiclo: 'anulado',
      }),
      gasto({
        id: 'g4',
        mensajeId: 'm3',
        fecha: '2026-01-11',
        montoMenor: null,
        categoriaId: null,
        concepto: 'filtro',
        estadoCiclo: 'propuesto',
      }),
    ]);

    const resumenes = await listarResumenesDeDias(db);

    expect(resumenes.map((resumen) => resumen.fecha)).toEqual([
      '2026-01-11',
      '2026-01-10',
    ]);

    expect(resumenes[0]).toEqual({
      fecha: '2026-01-11',
      totalMenor: 0,
      cantidadGastos: 1,
      cantidadAnulados: 0,
      cantidadSinCategoria: 1,
      cantidadSinRevisar: 1,
      cantidadSinMonto: 1,
    });

    expect(resumenes[1]).toEqual({
      fecha: '2026-01-10',
      totalMenor: 7_500_000,
      cantidadGastos: 3,
      cantidadAnulados: 1,
      cantidadSinCategoria: 0,
      cantidadSinRevisar: 1,
      cantidadSinMonto: 0,
    });
  });
});
