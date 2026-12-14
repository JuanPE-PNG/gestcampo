/**
 * Render del informe a HTML para imprimir a PDF.
 *
 * Es una función pura: mismo informe, mismo HTML. El PDF se genera después
 * con expo-print, en el teléfono y sin internet.
 */

import { formatearFechaLarga } from '@/domain/fechas';
import { formatearMonto, precioUnitarioMenor } from '@/domain/money';

import type { Informe } from './informe';
import type { TipoPeriodo } from './periodo';

const TITULOS: Record<TipoPeriodo, string> = {
  diario: 'Informe diario',
  semanal: 'Informe semanal',
  mensual: 'Informe mensual',
  anual: 'Informe anual',
  personalizado: 'Informe del período',
};

function esc(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fechaHora(iso: string): string {
  const fecha = new Date(iso);
  const dia = String(fecha.getDate()).padStart(2, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const anio = fecha.getFullYear();
  const hora = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${anio} ${hora}:${minutos}`;
}

function rangoDe(informe: Informe): string {
  if (informe.desde === informe.hasta) {
    return formatearFechaLarga(informe.desde);
  }
  return `${formatearFechaLarga(informe.desde)} al ${formatearFechaLarga(informe.hasta)}`;
}

function porcentaje(total: number, parte: number): number {
  return total === 0 ? 0 : Math.round((parte / total) * 100);
}

export function generarHtmlInforme(informe: Informe): string {
  const filasCategoria = informe.porCategoria
    .map(
      (grupo) => `
        <tr>
          <td>${esc(grupo.nombre)}</td>
          <td class="num">${grupo.cantidad}</td>
          <td class="num">${formatearMonto(grupo.totalMenor)}</td>
          <td class="num">${porcentaje(informe.totalMenor, grupo.totalMenor)}%</td>
        </tr>`,
    )
    .join('');

  const filasEquipo = informe.porEquipo
    .map(
      (grupo) => `
        <tr>
          <td>${esc(grupo.nombre)}</td>
          <td class="num">${grupo.cantidad}</td>
          <td class="num">${formatearMonto(grupo.totalMenor)}</td>
        </tr>`,
    )
    .join('');

  const filasDia = informe.porDia
    .map(
      (grupo) => `
        <tr>
          <td>${esc(grupo.nombre)}</td>
          <td class="num">${grupo.cantidad}</td>
          <td class="num">${formatearMonto(grupo.totalMenor)}</td>
        </tr>`,
    )
    .join('');

  const filasGastos =
    informe.gastos.length === 0
      ? '<tr><td colspan="5">Sin gastos en el período.</td></tr>'
      : informe.gastos
          .map((gasto) => {
            const unitario = precioUnitarioMenor(
              gasto.montoMenor,
              gasto.cantidad,
            );
            const cantidad =
              gasto.cantidad !== null && gasto.cantidad > 1
                ? `${gasto.cantidad}${gasto.unidad ? ` ${esc(gasto.unidad)}` : ''}`
                : '—';

            return `
              <tr>
                <td>${esc(gasto.fecha)}</td>
                <td>
                  ${esc(gasto.concepto)}${
                    gasto.etiqueta
                      ? ` <span class="etiqueta">(${esc(gasto.etiqueta)})</span>`
                      : ''
                  }
                  <div class="sub">${esc(gasto.categoriaNombre)}${
                    gasto.equipo ? ` · ${esc(gasto.equipo)}` : ''
                  }</div>
                </td>
                <td class="num">${cantidad}</td>
                <td class="num">${
                  unitario === null ? '—' : formatearMonto(unitario)
                }</td>
                <td class="num">${
                  gasto.montoMenor === null
                    ? '<span class="sin-monto">Sin monto</span>'
                    : formatearMonto(gasto.montoMenor)
                }</td>
              </tr>`;
          })
          .join('');

  const totalGastosHtml =
    informe.gastos.length > 0
      ? `
    <tfoot>
      <tr class="total">
        <td colspan="4">Total</td>
        <td class="num">${formatearMonto(informe.totalMenor)}</td>
      </tr>
    </tfoot>`
      : '';

  const problemas: string[] = [];
  if (informe.calidad.sinMonto > 0) {
    problemas.push(`${informe.calidad.sinMonto} sin monto`);
  }
  if (informe.calidad.sinCategoria > 0) {
    problemas.push(`${informe.calidad.sinCategoria} sin categoría`);
  }
  if (informe.calidad.sinRevisar > 0) {
    problemas.push(`${informe.calidad.sinRevisar} sin revisar`);
  }

  const calidadHtml =
    problemas.length > 0
      ? `<div class="calidad">Revisar: ${problemas.join(' · ')}</div>`
      : '<div class="calidad ok">Datos completos: sin pendientes de monto, categoría ni revisión.</div>';

  const promedio =
    informe.cantidadGastos === 0
      ? 0
      : Math.round(informe.totalMenor / informe.cantidadGastos);

  const equiposHtml =
    informe.porEquipo.length > 0
      ? `
        <h2>Gastos por equipo</h2>
        <table>
          <thead>
            <tr><th>Equipo</th><th class="num">Gastos</th><th class="num">Total</th></tr>
          </thead>
          <tbody>${filasEquipo}</tbody>
        </table>`
      : '';

  const diasHtml =
    informe.porDia.length > 1
      ? `
        <h2>Totales por día</h2>
        <table>
          <thead>
            <tr><th>Día</th><th class="num">Gastos</th><th class="num">Total</th></tr>
          </thead>
          <tbody>${filasDia}</tbody>
        </table>`
      : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #14181c;
      margin: 0;
      padding: 32px;
      font-size: 12px;
    }
    header {
      border-bottom: 3px solid #14532d;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .marca {
      color: #14532d;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: 0.4px;
    }
    h1 { font-size: 18px; margin: 6px 0 2px; }
    .periodo { color: #5b6670; font-size: 13px; }
    .meta { color: #5b6670; font-size: 10px; margin-top: 4px; }
    .tarjetas { display: flex; gap: 10px; margin: 18px 0; }
    .tarjeta {
      flex: 1;
      border: 1px solid #dce1e4;
      border-radius: 8px;
      padding: 10px 12px;
      background: #fbfcfa;
    }
    .tarjeta .label {
      color: #5b6670;
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .tarjeta .valor { font-size: 18px; font-weight: 800; margin-top: 2px; }
    h2 {
      font-size: 12px;
      margin: 20px 0 8px;
      color: #14532d;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    table { width: 100%; border-collapse: collapse; }
    th {
      text-align: left;
      font-size: 10px;
      color: #14532d;
      background: #edf2ee;
      border-bottom: 1px solid #c9d6cc;
      padding: 6px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    td { padding: 6px; border-bottom: 1px solid #eef1f4; vertical-align: top; }
    tbody tr:nth-child(even) { background: #f7f8f6; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    tr { page-break-inside: avoid; }
    .sub { color: #5b6670; font-size: 9px; margin-top: 1px; }
    tfoot td {
      border-top: 2px solid #14532d;
      border-bottom: none;
      font-weight: 800;
      padding-top: 8px;
    }
    .etiqueta { color: #5b6670; font-size: 10px; }
    .sin-monto { color: #b45309; font-weight: 700; }
    .calidad {
      background: #fef3c7;
      border: 1px solid #fde68a;
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 10px;
      margin: 14px 0;
    }
    .calidad.ok { background: #ecfdf5; border-color: #a7f3d0; }
    footer {
      margin-top: 24px;
      border-top: 1px solid #dce1e4;
      padding-top: 8px;
      color: #5b6670;
      font-size: 9px;
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
  </style>
</head>
<body>
  <header>
    <div class="marca">GestCampo</div>
    <h1>${TITULOS[informe.tipo]}</h1>
    <div class="periodo">${rangoDe(informe)}</div>
    <div class="meta">Generado el ${fechaHora(informe.generadoEn)}</div>
  </header>

  <div class="tarjetas">
    <div class="tarjeta">
      <div class="label">Total</div>
      <div class="valor">${formatearMonto(informe.totalMenor)}</div>
    </div>
    <div class="tarjeta">
      <div class="label">Gastos</div>
      <div class="valor">${informe.cantidadGastos}</div>
    </div>
    <div class="tarjeta">
      <div class="label">Promedio</div>
      <div class="valor">${formatearMonto(promedio)}</div>
    </div>
    <div class="tarjeta">
      <div class="label">Anulados</div>
      <div class="valor">${informe.cantidadAnulados}</div>
    </div>
  </div>

  ${calidadHtml}

  <h2>Gastos por categoría</h2>
  <table>
    <thead>
      <tr>
        <th>Categoría</th>
        <th class="num">Gastos</th>
        <th class="num">Total</th>
        <th class="num">%</th>
      </tr>
    </thead>
    <tbody>${filasCategoria}</tbody>
  </table>

  ${equiposHtml}
  ${diasHtml}

  <h2>Detalle de gastos</h2>
  <table>
    <thead>
      <tr>
        <th>Fecha</th>
        <th>Concepto</th>
        <th class="num">Cantidad</th>
        <th class="num">P. unitario</th>
        <th class="num">Monto</th>
      </tr>
    </thead>
    <tbody>${filasGastos}</tbody>
    ${totalGastosHtml}
  </table>

  <footer>
    <span>GestCampo · ${esc(rangoDe(informe))}</span>
    <span>Generado ${fechaHora(informe.generadoEn)} · ${informe.hash}</span>
  </footer>
</body>
</html>`;
}
