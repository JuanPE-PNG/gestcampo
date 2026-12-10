import { PASOS_ONBOARDING, TOTAL_PASOS } from './onboarding';

describe('onboarding', () => {
  it('tiene tres pasos', () => {
    expect(TOTAL_PASOS).toBe(3);
    expect(PASOS_ONBOARDING).toHaveLength(3);
  });

  it('cada paso tiene ícono, título y texto', () => {
    for (const paso of PASOS_ONBOARDING) {
      expect(paso.icono.length).toBeGreaterThan(0);
      expect(paso.titulo.length).toBeGreaterThan(0);
      expect(paso.texto.length).toBeGreaterThan(20);
    }
  });

  it('los títulos no se repiten', () => {
    const titulos = PASOS_ONBOARDING.map((paso) => paso.titulo);
    expect(new Set(titulos).size).toBe(titulos.length);
  });
});
