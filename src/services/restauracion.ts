import { getDb } from '@/data/db-expo';
import { vaciarParaRestaurar } from '@/data/restauracion-repositorio';
import {
  interpretarRespuestaRestauracion,
  type ResultadoRestauracion,
} from '@/domain/restauracion';
import { supabase } from '@/lib/supabase';

/**
 * Restaura una copia en el servidor y deja la base local lista para volver a
 * bajar. El servidor guarda antes una copia manual del estado actual y deja el
 * registro en auditoría.
 */
export async function restaurarCopia(
  backupId: string,
): Promise<ResultadoRestauracion> {
  const { data, error } = await supabase.rpc('restaurar_backup', {
    p_backup_id: backupId,
  });

  if (error) throw new Error(error.message);

  const resultado = interpretarRespuestaRestauracion(data);

  // El servidor ya restauró. Se vacía lo local (incluido el outbox) para que
  // el próximo sync traiga exactamente el estado restaurado.
  const db = await getDb();
  await vaciarParaRestaurar(db);

  return resultado;
}
