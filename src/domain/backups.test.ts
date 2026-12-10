import {
  CUPOS_BACKUP,
  TOTAL_BACKUPS,
  esNivelBackup,
  etiquetaNivel,
  formatearBytes,
  interpretarFilaBackup,
} from './backups';

describe('backups', () => {
  it('suma 26 copias entre todos los niveles', () => {
    expect(CUPOS_BACKUP).toEqual({
      diario: 7,
      semanal: 4,
      mensual: 12,
      manual: 3,
    });
    expect(TOTAL_BACKUPS).toBe(26);
  });

  it('etiqueta los niveles', () => {
    expect(etiquetaNivel('diario')).toBe('Diario');
    expect(etiquetaNivel('manual')).toBe('Manual');
  });

  it('reconoce solo los niveles válidos', () => {
    expect(esNivelBackup('semanal')).toBe(true);
    expect(esNivelBackup('anual')).toBe(false);
  });

  it('formatea tamaños legibles', () => {
    expect(formatearBytes(512)).toBe('512 B');
    expect(formatearBytes(38 * 1024)).toBe('38 KB');
    expect(formatearBytes(1.2 * 1024 * 1024)).toBe('1,2 MB');
    expect(formatearBytes(Number.NaN)).toBe('—');
  });

  it('interpreta una fila de la tabla', () => {
    const fila = interpretarFilaBackup({
      id: 'b1',
      nivel: 'diario',
      creado_en: '2026-12-09T05:00:00.000Z',
      bytes: 2048,
      hash: 'abc',
    });

    expect(fila).toEqual({
      id: 'b1',
      nivel: 'diario',
      creadoEn: '2026-12-09T05:00:00.000Z',
      bytes: 2048,
      hash: 'abc',
    });
  });

  it('rechaza una fila incompleta o con nivel desconocido', () => {
    expect(() =>
      interpretarFilaBackup({ id: 'b1', nivel: 'anual', creado_en: '', bytes: 1, hash: 'x' }),
    ).toThrow();
    expect(() => interpretarFilaBackup(null)).toThrow();
  });
});
