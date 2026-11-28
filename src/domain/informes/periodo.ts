/**
 * Períodos de informe.
 *
 * Las fechas son días locales (YYYY-MM-DD). La semana va de lunes a domingo.
 */

import type { FechaLocal } from '@/domain/types';

export type TipoPeriodo =
  | 'diario'
  | 'semanal'
  | 'mensual'
  | 'anual'
  | 'personalizado';

export type Periodo = {
  tipo: TipoPeriodo;
  desde: FechaLocal;
  hasta: FechaLocal;
};

function parsear(fecha: FechaLocal): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    throw new Error(`Fecha inválida: ${fecha}`);
  }

  const [anio, mes, dia] = fecha.split('-').map(Number);
  const resultado = new Date(anio, mes - 1, dia, 12);

  if (
    resultado.getFullYear() !== anio ||
    resultado.getMonth() !== mes - 1 ||
    resultado.getDate() !== dia
  ) {
    throw new Error(`Fecha inválida: ${fecha}`);
  }

  return resultado;
}

function formatear(fecha: Date): FechaLocal {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function sumarDias(fecha: Date, dias: number): Date {
  const copia = new Date(fecha);
  copia.setDate(copia.getDate() + dias);
  return copia;
}

export function calcularPeriodo(
  tipo: TipoPeriodo,
  referencia: FechaLocal,
  personalizado?: { desde: FechaLocal; hasta: FechaLocal },
): Periodo {
  if (tipo === 'personalizado') {
    if (!personalizado) {
      throw new Error('Falta el rango personalizado.');
    }
    if (personalizado.desde > personalizado.hasta) {
      throw new Error('El rango personalizado está invertido.');
    }
    parsear(personalizado.desde);
    parsear(personalizado.hasta);
    return { tipo, ...personalizado };
  }

  const base = parsear(referencia);

  if (tipo === 'diario') {
    return { tipo, desde: referencia, hasta: referencia };
  }

  if (tipo === 'semanal') {
    const diaSemana = base.getDay(); // 0 = domingo
    const desplazamiento = diaSemana === 0 ? -6 : 1 - diaSemana;
    const lunes = sumarDias(base, desplazamiento);

    return {
      tipo,
      desde: formatear(lunes),
      hasta: formatear(sumarDias(lunes, 6)),
    };
  }

  if (tipo === 'mensual') {
    const primero = new Date(base.getFullYear(), base.getMonth(), 1, 12);
    const ultimo = new Date(base.getFullYear(), base.getMonth() + 1, 0, 12);

    return {
      tipo,
      desde: formatear(primero),
      hasta: formatear(ultimo),
    };
  }

  const primero = new Date(base.getFullYear(), 0, 1, 12);
  const ultimo = new Date(base.getFullYear(), 11, 31, 12);

  return {
    tipo: 'anual',
    desde: formatear(primero),
    hasta: formatear(ultimo),
  };
}
