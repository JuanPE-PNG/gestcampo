import {
  diasHasta,
  evaluarLicencia,
  interpretarLicenciaGuardada,
  interpretarRespuestaSuscripcion,
  type Licencia,
} from './suscripcion';

const licencia = (vence: string, estado: Licencia['estado'] = 'vigente'): Licencia => ({
  cuentaId: 'cuenta-1',
  plan: 'anual',
  vence,
  estado,
  consultadaEn: '2026-12-09T12:00:00.000Z',
});

describe('diasHasta', () => {
  it('cuenta los días entre dos fechas', () => {
    expect(diasHasta('2026-12-20', '2026-12-09')).toBe(11);
    expect(diasHasta('2026-12-09', '2026-12-09')).toBe(0);
    expect(diasHasta('2026-12-08', '2026-12-09')).toBe(-1);
  });

  it('devuelve null con una fecha inválida', () => {
    expect(diasHasta('20/12/2026', '2026-12-09')).toBeNull();
  });
});

describe('evaluarLicencia', () => {
  it('deja pasar una suscripción vigente', () => {
    const evaluacion = evaluarLicencia(licencia('2027-12-09'), '2026-12-09');

    expect(evaluacion.estado).toBe('vigente');
    expect(evaluacion.bloqueada).toBe(false);
    expect(evaluacion.diasRestantes).toBe(365);
  });

  it('avisa cuando está por vencer sin bloquear', () => {
    const evaluacion = evaluarLicencia(licencia('2026-12-20'), '2026-12-09');

    expect(evaluacion.estado).toBe('por_vencer');
    expect(evaluacion.porVencer).toBe(true);
    expect(evaluacion.bloqueada).toBe(false);
    expect(evaluacion.diasRestantes).toBe(11);
  });

  it('sigue vigente el mismo día del vencimiento', () => {
    const evaluacion = evaluarLicencia(licencia('2026-12-09'), '2026-12-09');

    expect(evaluacion.estado).toBe('por_vencer');
    expect(evaluacion.bloqueada).toBe(false);
    expect(evaluacion.diasRestantes).toBe(0);
  });

  it('bloquea cuando ya venció', () => {
    const evaluacion = evaluarLicencia(licencia('2026-12-08'), '2026-12-09');

    expect(evaluacion.estado).toBe('vencida');
    expect(evaluacion.bloqueada).toBe(true);
    expect(evaluacion.diasRestantes).toBe(-1);
  });

  it('bloquea una cuenta sin suscripción', () => {
    const evaluacion = evaluarLicencia(
      { ...licencia('2026-12-09'), estado: 'sin_suscripcion', vence: null },
      '2026-12-09',
    );

    expect(evaluacion.estado).toBe('sin_suscripcion');
    expect(evaluacion.bloqueada).toBe(true);
  });

  it('bloquea una suscripción cancelada aunque la fecha esté lejos', () => {
    const evaluacion = evaluarLicencia(
      licencia('2027-12-09', 'cancelada'),
      '2026-12-09',
    );

    expect(evaluacion.estado).toBe('cancelada');
    expect(evaluacion.bloqueada).toBe(true);
  });

  it('no bloquea si nunca se pudo verificar', () => {
    expect(evaluarLicencia(null, '2026-12-09')).toEqual({
      estado: 'desconocida',
      bloqueada: false,
      porVencer: false,
      diasRestantes: null,
      vence: null,
    });
  });

  it('no bloquea si la fecha guardada no se puede leer', () => {
    const evaluacion = evaluarLicencia(licencia('fecha-rota'), '2026-12-09');

    expect(evaluacion.estado).toBe('desconocida');
    expect(evaluacion.bloqueada).toBe(false);
  });
});

describe('interpretarRespuestaSuscripcion', () => {
  it('arma la licencia con la respuesta del servidor', () => {
    const resultado = interpretarRespuestaSuscripcion(
      { estado: 'vigente', plan: 'anual', vence: '2027-12-09' },
      'cuenta-1',
      '2026-12-09T12:00:00.000Z',
    );

    expect(resultado).toEqual({
      cuentaId: 'cuenta-1',
      plan: 'anual',
      vence: '2027-12-09',
      estado: 'vigente',
      consultadaEn: '2026-12-09T12:00:00.000Z',
    });
  });

  it('acepta una cuenta sin suscripción', () => {
    const resultado = interpretarRespuestaSuscripcion(
      { estado: 'sin_suscripcion', plan: null, vence: null },
      'cuenta-1',
      '2026-12-09T12:00:00.000Z',
    );

    expect(resultado.vence).toBeNull();
    expect(resultado.estado).toBe('sin_suscripcion');
  });

  it('rechaza una respuesta desconocida', () => {
    expect(() =>
      interpretarRespuestaSuscripcion(
        { estado: 'regalada' },
        'cuenta-1',
        '2026-12-09T12:00:00.000Z',
      ),
    ).toThrow();
  });

  it('rechaza una suscripción sin fecha', () => {
    expect(() =>
      interpretarRespuestaSuscripcion(
        { estado: 'vigente', plan: 'anual', vence: null },
        'cuenta-1',
        '2026-12-09T12:00:00.000Z',
      ),
    ).toThrow();
  });
});

describe('interpretarLicenciaGuardada', () => {
  it('lee una licencia de la misma cuenta', () => {
    const guardada = JSON.stringify(licencia('2027-12-09'));
    expect(interpretarLicenciaGuardada(guardada, 'cuenta-1')?.vence).toBe(
      '2027-12-09',
    );
  });

  it('descarta la licencia de otra cuenta', () => {
    const guardada = JSON.stringify(licencia('2027-12-09'));
    expect(interpretarLicenciaGuardada(guardada, 'cuenta-2')).toBeNull();
  });

  it('descarta un valor roto o vacío', () => {
    expect(interpretarLicenciaGuardada('{roto', 'cuenta-1')).toBeNull();
    expect(interpretarLicenciaGuardada(null, 'cuenta-1')).toBeNull();
  });
});
