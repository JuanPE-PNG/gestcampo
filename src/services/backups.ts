import { interpretarFilaBackup, type BackupResumen } from '@/domain/backups';
import { supabase } from '@/lib/supabase';

const COLUMNAS = 'id,nivel,creado_en,bytes,hash';

/** Lista las copias de la cuenta. RLS filtra por cuenta. */
export async function cargarBackups(): Promise<BackupResumen[]> {
  const { data, error } = await supabase
    .from('backups')
    .select(COLUMNAS)
    .order('creado_en', { ascending: false });

  if (error) throw new Error(error.message);

  return (data ?? []).map(interpretarFilaBackup);
}

/** Copia manual a pedido. */
export async function crearBackupManual(): Promise<void> {
  const { error } = await supabase.rpc('crear_backup_manual');
  if (error) throw new Error(error.message);
}

/**
 * Copia automática al terminar de sincronizar. El servidor decide si hay
 * cambios y qué niveles corresponden (diario, semanal los domingos, mensual el
 * día 1). Nunca debe romper la sincronización.
 */
export async function crearBackupAutomatico(): Promise<void> {
  try {
    await supabase.rpc('crear_backup');
  } catch {
    // Sin red o función no disponible: la próxima sincronización reintenta.
  }
}
