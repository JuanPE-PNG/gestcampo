const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const MESES_LARGOS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function aFechaLocal(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

export function fechaLocalHoy(): string {
  return aFechaLocal(new Date());
}

/** Día local de un instante ISO. */
export function fechaLocalDeInstante(instante: string): string {
  return aFechaLocal(new Date(instante));
}

function fechaLocalAyer(): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() - 1);
  return aFechaLocal(fecha);
}

function esFechaValida(fecha: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha);
}

/** “Hoy”, “Ayer” o “25 nov 2026”. */
export function formatearDia(fecha: string): string {
  if (!esFechaValida(fecha)) return fecha;
  if (fecha === fechaLocalHoy()) return 'Hoy';
  if (fecha === fechaLocalAyer()) return 'Ayer';

  const [anio, mes, dia] = fecha.split('-').map(Number);
  return `${dia} ${MESES_CORTOS[mes - 1]} ${anio}`;
}

/** “25 de noviembre de 2026”. */
export function formatearFechaLarga(fecha: string): string {
  if (!esFechaValida(fecha)) return fecha;

  const [anio, mes, dia] = fecha.split('-').map(Number);
  return `${dia} de ${MESES_LARGOS[mes - 1]} de ${anio}`;
}
