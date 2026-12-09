/**
 * Suscripción anual y licencia local (F6.2).
 *
 * El servidor es la autoridad: devuelve el estado de la suscripción y la fecha
 * de vencimiento. El teléfono guarda una copia para poder decidir sin red.
 *
 * Regla de negocio: al vencer, **bloqueo total**. Los datos no se borran y el
 * login sigue disponible para renovar.
 */

export type EstadoSuscripcion =
  | 'vigente'
  | 'vencida'
  | 'cancelada'
  | 'sin_suscripcion';

export type Licencia = {
  cuentaId: string;
  plan: string | null;
  /** Día local `YYYY-MM-DD`; null cuando la cuenta no tiene suscripción. */
  vence: string | null;
  estado: EstadoSuscripcion;
  /** Instante ISO de la última verificación contra el servidor. */
  consultadaEn: string;
};

export type EstadoLicencia = EstadoSuscripcion | 'por_vencer' | 'desconocida';

export type EvaluacionLicencia = {
  estado: EstadoLicencia;
  /** true = la app queda bloqueada por completo. */
  bloqueada: boolean;
  porVencer: boolean;
  diasRestantes: number | null;
  vence: string | null;
};

/** Días de aviso antes del vencimiento. */
export const DIAS_AVISO = 15;

export const LICENCIA_DESCONOCIDA: EvaluacionLicencia = {
  estado: 'desconocida',
  bloqueada: false,
  porVencer: false,
  diasRestantes: null,
  vence: null,
};

function aDias(fecha: string): number | null {
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!coincidencia) return null;

  const [, anio, mes, dia] = coincidencia;
  return Date.UTC(Number(anio), Number(mes) - 1, Number(dia)) / 86_400_000;
}

/** Días que faltan para `vence` desde `hoy`. Negativo si ya pasó. */
export function diasHasta(vence: string, hoy: string): number | null {
  const fin = aDias(vence);
  const inicio = aDias(hoy);
  if (fin === null || inicio === null) return null;
  return fin - inicio;
}

/**
 * Decide si la app está bloqueada. Es pura y recibe “hoy” para poder probarla.
 */
export function evaluarLicencia(
  licencia: Licencia | null,
  hoy: string,
): EvaluacionLicencia {
  if (!licencia) return LICENCIA_DESCONOCIDA;

  if (licencia.estado === 'sin_suscripcion') {
    return {
      estado: 'sin_suscripcion',
      bloqueada: true,
      porVencer: false,
      diasRestantes: null,
      vence: null,
    };
  }

  if (licencia.estado === 'cancelada') {
    return {
      estado: 'cancelada',
      bloqueada: true,
      porVencer: false,
      diasRestantes: null,
      vence: licencia.vence,
    };
  }

  const dias = licencia.vence ? diasHasta(licencia.vence, hoy) : null;

  // Sin fecha válida no se puede decidir: no se bloquea por las dudas.
  if (dias === null) {
    return { ...LICENCIA_DESCONOCIDA, vence: licencia.vence };
  }

  if (licencia.estado === 'vencida' || dias < 0) {
    return {
      estado: 'vencida',
      bloqueada: true,
      porVencer: false,
      diasRestantes: dias,
      vence: licencia.vence,
    };
  }

  return {
    estado: dias <= DIAS_AVISO ? 'por_vencer' : 'vigente',
    bloqueada: false,
    porVencer: dias <= DIAS_AVISO,
    diasRestantes: dias,
    vence: licencia.vence,
  };
}

function fechaValida(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const fecha = valor.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : null;
}

/**
 * Interpreta la respuesta de la función `estado_suscripcion` de Supabase.
 * Lanza si la respuesta no tiene la forma esperada.
 */
export function interpretarRespuestaSuscripcion(
  data: unknown,
  cuentaId: string,
  consultadaEn: string,
): Licencia {
  if (typeof data !== 'object' || data === null) {
    throw new Error('Respuesta de suscripción inválida.');
  }

  const respuesta = data as Record<string, unknown>;
  const estado = respuesta.estado;

  if (
    estado !== 'vigente' &&
    estado !== 'vencida' &&
    estado !== 'cancelada' &&
    estado !== 'sin_suscripcion'
  ) {
    throw new Error('Respuesta de suscripción inválida.');
  }

  const vence = fechaValida(respuesta.vence);

  if (estado !== 'sin_suscripcion' && vence === null) {
    throw new Error('Respuesta de suscripción sin fecha de vencimiento.');
  }

  return {
    cuentaId,
    plan: typeof respuesta.plan === 'string' ? respuesta.plan : null,
    vence,
    estado,
    consultadaEn,
  };
}

/**
 * Lee la licencia guardada en el teléfono. Devuelve null si falta, está rota
 * o pertenece a otra cuenta.
 */
export function interpretarLicenciaGuardada(
  valor: string | null,
  cuentaId: string,
): Licencia | null {
  if (!valor) return null;

  try {
    const dato = JSON.parse(valor) as Record<string, unknown>;
    if (dato.cuentaId !== cuentaId) return null;

    return interpretarRespuestaSuscripcion(
      dato,
      cuentaId,
      typeof dato.consultadaEn === 'string' ? dato.consultadaEn : '',
    );
  } catch {
    return null;
  }
}
