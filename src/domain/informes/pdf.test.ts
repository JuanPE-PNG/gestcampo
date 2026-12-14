import type { Categoria, Gasto } from '@/domain/types';

import { construirInforme } from './informe';
import { generarHtmlInforme } from './pdf';

const categorias: Categoria[] = [
  {
    id: 'insumos',
    nombre: 'Insumos & Repuestos',
    orden: 1,
    esRespaldo: false,
    creadoEn: '',
  },
  { id: 'otros', nombre: 'Otros', orden: 2, esRespaldo: true, creadoEn: '' },
];

const generadoEn = '2026-11-29T12:00:00.000Z';

function gasto(parcial: Partial<Gasto> & { id: string }): Gasto {
  return {
    mensajeId: 'm1',
    fecha: '2026-11-28',
    creadoEn: '2026-11-28T12:00:00.000Z',
    actualizadoEn: '2026-11-28T12:00:00.000Z',
    montoMenor: 4_500_000,
    moneda: 'COP',
    concepto: 'aceite',
    categoriaId: 'insumos',
    etiqueta: null,
    equipo: 'tractor',
    cantidad: null,
    unidad: null,
    nota: null,
    confianza: { monto: 0.9, concepto: 0.9, categoria: 0.9 },
    estadoCiclo: 'revisado',
    estadoSync: 'local',
    version: 1,
    ...parcial,
  };
}

const informe = construirInforme({
  tipo: 'mensual',
  desde: '2026-11-01',
  hasta: '2026-11-30',
  generadoEn,
  categorias,
  gastos: [
    gasto({ id: 'g1' }),
    gasto({
      id: 'g2',
      concepto: '<script>alert(1)</script>',
      montoMenor: null,
      equipo: null,
    }),
  ],
});

describe('generarHtmlInforme', () => {
  it('incluye marca, período, total y hash', () => {
    const html = generarHtmlInforme(informe);

    expect(html).toContain('GestCampo');
    expect(html).toContain('Informe mensual');
    expect(html).toContain('1 de noviembre de 2026 al 30 de noviembre de 2026');
    expect(html).toContain('45.000');
    expect(html).toContain(informe.hash);
  });

  it('escapa el contenido escrito por el usuario', () => {
    const html = generarHtmlInforme(informe);

    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('marca los gastos sin monto y la calidad del dato', () => {
    const html = generarHtmlInforme(informe);

    expect(html).toContain('Sin monto');
    expect(html).toContain('1 sin monto');
  });

  it('incluye categorías y equipos', () => {
    const html = generarHtmlInforme(informe);

    expect(html).toContain('Insumos &amp; Repuestos');
    expect(html).toContain('Gastos por equipo');
    expect(html).toContain('tractor');
  });

  it('muestra cantidad y precio unitario cuando hay varias unidades', () => {
    const conCantidad = construirInforme({
      tipo: 'diario',
      desde: '2026-11-28',
      hasta: '2026-11-28',
      generadoEn,
      categorias,
      gastos: [
        gasto({
          id: 'g3',
          concepto: 'tuercas',
          montoMenor: 1_200_000,
          cantidad: 12,
          unidad: 'unidades',
          equipo: null,
        }),
      ],
    });

    const html = generarHtmlInforme(conCantidad);

    expect(html).toContain('P. unitario');
    expect(html).toContain('12 unidades');
    expect(html).toContain('1.000');
    expect(html).toContain('12.000');
    expect(html).toContain('colspan="4">Total');
  });
});
