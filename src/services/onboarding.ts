import { getDb } from '@/data/db-expo';
import { guardarMeta, obtenerMeta } from '@/data/meta-repositorio';

const CLAVE = 'onboarding';

/** Se muestra una sola vez por instalación, después del primer login. */
export async function debeMostrarOnboarding(): Promise<boolean> {
  const db = await getDb();
  return (await obtenerMeta(db, CLAVE)) !== '1';
}

export async function marcarOnboardingVisto(): Promise<void> {
  const db = await getDb();
  await guardarMeta(db, CLAVE, '1');
}
