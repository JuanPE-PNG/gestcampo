import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import { getDb } from '@/data/db-expo';
import { guardarMeta, obtenerMeta } from '@/data/meta-repositorio';
import { supabase } from '@/lib/supabase';

type AuthContexto = {
  sesion: Session | null;
  cargando: boolean;
  iniciarSesion: (email: string, password: string) => Promise<void>;
  cerrarSesion: () => Promise<void>;
};

const Contexto = createContext<AuthContexto | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!activo) return;
      setSesion(data.session);
      setCargando(false);
    });

    const { data: suscripcion } = supabase.auth.onAuthStateChange(
      (_evento, sesionActual) => {
        setSesion(sesionActual);
      },
    );

    return () => {
      activo = false;
      suscripcion.subscription.unsubscribe();
    };
  }, []);

  const iniciarSesion = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) throw new Error(error.message);

    if (data.user) {
      const db = await getDb();
      const cuentaGuardada = await obtenerMeta(db, 'cuenta_id');

      if (cuentaGuardada && cuentaGuardada !== data.user.id) {
        await supabase.auth.signOut();
        throw new Error(
          'Este teléfono ya tiene datos de otra cuenta. Usá la cuenta original.',
        );
      }

      if (!cuentaGuardada) {
        await guardarMeta(db, 'cuenta_id', data.user.id);
      }
    }
  };

  const cerrarSesion = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
  };

  return (
    <Contexto.Provider
      value={{ sesion, cargando, iniciarSesion, cerrarSesion }}>
      {children}
    </Contexto.Provider>
  );
}

export function useAuth(): AuthContexto {
  const contexto = useContext(Contexto);
  if (!contexto) {
    throw new Error('useAuth debe usarse dentro de AuthProvider.');
  }
  return contexto;
}
