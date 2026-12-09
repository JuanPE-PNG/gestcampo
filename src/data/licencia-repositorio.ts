import {
  interpretarLicenciaGuardada,
  type Licencia,
} from '@/domain/suscripcion';

import { guardarMeta, obtenerMeta } from './meta-repositorio';
import type { BaseDatos } from './tipos';

const CLAVE_LICENCIA = 'licencia';

/** Guarda la última respuesta del servidor sobre la suscripción. */
export async function guardarLicencia(
  db: BaseDatos,
  licencia: Licencia,
): Promise<void> {
  await guardarMeta(db, CLAVE_LICENCIA, JSON.stringify(licencia));
}

/** Lee la licencia guardada. Devuelve null si falta o es de otra cuenta. */
export async function leerLicencia(
  db: BaseDatos,
  cuentaId: string,
): Promise<Licencia | null> {
  const valor = await obtenerMeta(db, CLAVE_LICENCIA);
  return interpretarLicenciaGuardada(valor, cuentaId);
}
