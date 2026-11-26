/**
 * Conversión de borradores del parser a gastos persistibles.
 *
 * Es una función pura: recibe el mensaje, el resultado del parser y los
 * generadores de id y tiempo. Así se puede probar sin Expo ni base de datos.
 */

import { MONEDA } from '@/config';
import type { ResultadoParseo } from '@/domain/parser/types';
import type { Gasto, InstanteISO, Mensaje } from '@/domain/types';

export type GeneradorGastos = {
  id: () => string;
  ahora: () => InstanteISO;
};

/** Día local (YYYY-MM-DD) del instante en que se escribió el mensaje. */
export function fechaLocalDe(instante: InstanteISO): string {
  const fecha = new Date(instante);
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

export function gastosDesdeParseo(
  mensaje: Mensaje,
  resultado: ResultadoParseo,
  generar: GeneradorGastos,
): Gasto[] {
  const fecha = fechaLocalDe(mensaje.creadoEn);
  const ahora = generar.ahora();

  return resultado.items.map((item) => ({
    id: generar.id(),
    mensajeId: mensaje.id,
    fecha,
    creadoEn: ahora,
    actualizadoEn: ahora,
    montoMenor: item.montoMenor,
    moneda: MONEDA,
    concepto: item.concepto,
    categoriaId: item.categoriaId,
    etiqueta: item.etiqueta,
    equipo: item.equipo,
    cantidad: item.cantidad,
    unidad: item.unidad,
    nota: null,
    confianza: { ...item.confianza },
    estadoCiclo: 'propuesto',
    estadoSync: 'local',
    version: 1,
  }));
}
