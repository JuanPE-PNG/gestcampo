import { listarCategorias } from '@/data/categorias-repositorio';
import { getDb } from '@/data/db-expo';
import { listarGastosEntreFechas } from '@/data/gastos-repositorio';
import { fechaLocalHoy } from '@/domain/fechas';
import { construirInforme, type Informe } from '@/domain/informes/informe';
import {
  calcularPeriodo,
  type TipoPeriodo,
} from '@/domain/informes/periodo';

export type OpcionesInforme = {
  tipo: TipoPeriodo;
  referencia?: string;
  personalizado?: { desde: string; hasta: string };
};

export async function generarInforme(
  opciones: OpcionesInforme,
): Promise<Informe> {
  const referencia = opciones.referencia ?? fechaLocalHoy();
  const periodo = calcularPeriodo(
    opciones.tipo,
    referencia,
    opciones.personalizado,
  );

  const db = await getDb();
  const [gastos, categorias] = await Promise.all([
    listarGastosEntreFechas(db, periodo.desde, periodo.hasta),
    listarCategorias(db),
  ]);

  return construirInforme({
    tipo: periodo.tipo,
    desde: periodo.desde,
    hasta: periodo.hasta,
    generadoEn: new Date().toISOString(),
    gastos,
    categorias,
  });
}
