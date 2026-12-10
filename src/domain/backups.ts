/**
 * Backups del servidor (F6.2).
 *
 * El servidor guarda una foto del estado sincronizado de la cuenta. La app
 * solo muestra el listado y puede pedir una copia manual.
 */

export type NivelBackup = 'diario' | 'semanal' | 'mensual' | 'manual';

export type BackupResumen = {
  id: string;
  nivel: NivelBackup;
  /** Instante ISO. */
  creadoEn: string;
  bytes: number;
  hash: string;
};

/** Retención escalonada definida en `docs/CUENTAS_Y_BACKUPS.md`. */
export const CUPOS_BACKUP: Record<NivelBackup, number> = {
  diario: 7,
  semanal: 4,
  mensual: 12,
  manual: 3,
};

export const TOTAL_BACKUPS = Object.values(CUPOS_BACKUP).reduce(
  (suma, cupo) => suma + cupo,
  0,
);

const ETIQUETAS: Record<NivelBackup, string> = {
  diario: 'Diario',
  semanal: 'Semanal',
  mensual: 'Mensual',
  manual: 'Manual',
};

export function esNivelBackup(valor: unknown): valor is NivelBackup {
  return valor === 'diario' || valor === 'semanal' || valor === 'mensual' || valor === 'manual';
}

export function etiquetaNivel(nivel: NivelBackup): string {
  return ETIQUETAS[nivel];
}

/** “512 B”, “38 KB” o “1,2 MB”. */
export function formatearBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/** Valida una fila de la tabla `backups` antes de mostrarla. */
export function interpretarFilaBackup(fila: unknown): BackupResumen {
  if (typeof fila !== 'object' || fila === null) {
    throw new Error('Backup inválido.');
  }

  const dato = fila as Record<string, unknown>;
  const bytes = Number(dato.bytes);

  if (
    typeof dato.id !== 'string' ||
    !esNivelBackup(dato.nivel) ||
    typeof dato.creado_en !== 'string' ||
    typeof dato.hash !== 'string' ||
    !Number.isFinite(bytes)
  ) {
    throw new Error('Backup inválido.');
  }

  return {
    id: dato.id,
    nivel: dato.nivel,
    creadoEn: dato.creado_en,
    bytes,
    hash: dato.hash,
  };
}
