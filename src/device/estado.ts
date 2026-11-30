export type EstadoDispositivo = 'activo' | 'otro';

export type RespuestaDispositivo = {
  estado: EstadoDispositivo;
  nombreOtro: string | null;
};

/**
 * Interpreta la respuesta de la función `registrar_dispositivo` de Supabase.
 * Es pura para poder probarla sin red.
 */
export function interpretarEstadoDispositivo(
  data: unknown,
): RespuestaDispositivo {
  if (typeof data !== 'object' || data === null) {
    throw new Error('Respuesta de dispositivo inválida.');
  }

  const respuesta = data as Record<string, unknown>;

  if (respuesta.estado === 'activo') {
    return { estado: 'activo', nombreOtro: null };
  }

  if (respuesta.estado === 'otro_dispositivo') {
    return {
      estado: 'otro',
      nombreOtro:
        typeof respuesta.nombre === 'string' ? respuesta.nombre : null,
    };
  }

  throw new Error('Respuesta de dispositivo inválida.');
}
