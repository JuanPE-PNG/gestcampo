/**
 * Contenido del onboarding (F8).
 *
 * Tres pasos: qué hace la app, cómo se revisa el día y cómo se comparte.
 * Es texto puro para poder probarlo y cambiarlo sin tocar la pantalla.
 */

import type { ComponentProps } from 'react';

import type Ionicons from '@expo/vector-icons/Ionicons';

type Icono = ComponentProps<typeof Ionicons>['name'];

export type PasoOnboarding = {
  icono: Icono;
  titulo: string;
  texto: string;
};

export const PASOS_ONBOARDING: PasoOnboarding[] = [
  {
    icono: 'chatbubbles-outline',
    titulo: 'Anota como en WhatsApp',
    texto:
      'Escribe o graba lo que gastaste, como se lo contarías a alguien. Se guarda al instante, aunque no haya señal.',
  },
  {
    icono: 'calendar-outline',
    titulo: 'Revisa el día',
    texto:
      'Cada anotación aparece en Días con su total. Corrige, revisa o anula cuando quieras: ningún día se cierra.',
  },
  {
    icono: 'document-text-outline',
    titulo: 'Comparte el informe',
    texto:
      'Genera el PDF para entregar y el Excel para trabajar los números. Todo sale del teléfono, sin internet.',
  },
];

export const TOTAL_PASOS = PASOS_ONBOARDING.length;
