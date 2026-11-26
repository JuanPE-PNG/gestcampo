import type { DiaResumen } from '@/domain/types';

import type { BaseDatos } from './tipos';

type FilaResumen = {
  fecha: string;
  total_menor: number;
  cantidad: number;
  anulados: number;
  sin_categoria: number;
  sin_revisar: number;
  sin_monto: number;
};

/** Resumen por día, del más reciente al más viejo. */
export async function listarResumenesDeDias(
  db: BaseDatos,
): Promise<DiaResumen[]> {
  const filas = await db.getAllAsync<FilaResumen>(
    `SELECT
       fecha,
       COALESCE(SUM(CASE WHEN estado_ciclo <> 'anulado' THEN monto_menor END), 0) AS total_menor,
       COUNT(*) AS cantidad,
       COALESCE(SUM(CASE WHEN estado_ciclo = 'anulado' THEN 1 ELSE 0 END), 0) AS anulados,
       COALESCE(SUM(CASE WHEN categoria_id IS NULL THEN 1 ELSE 0 END), 0) AS sin_categoria,
       COALESCE(SUM(CASE WHEN estado_ciclo = 'propuesto' THEN 1 ELSE 0 END), 0) AS sin_revisar,
       COALESCE(SUM(CASE WHEN monto_menor IS NULL THEN 1 ELSE 0 END), 0) AS sin_monto
     FROM gastos
     GROUP BY fecha
     ORDER BY fecha DESC`,
  );

  return filas.map((fila) => ({
    fecha: fila.fecha,
    totalMenor: fila.total_menor,
    cantidadGastos: fila.cantidad,
    cantidadAnulados: fila.anulados,
    cantidadSinCategoria: fila.sin_categoria,
    cantidadSinRevisar: fila.sin_revisar,
    cantidadSinMonto: fila.sin_monto,
  }));
}
