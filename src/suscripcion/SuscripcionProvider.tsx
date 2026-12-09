import {
  useCallback,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { getDb } from '@/data/db-expo';
import { guardarLicencia, leerLicencia } from '@/data/licencia-repositorio';
import { fechaLocalHoy } from '@/domain/fechas';
import {
  LICENCIA_DESCONOCIDA,
  evaluarLicencia,
  interpretarRespuestaSuscripcion,
  type EvaluacionLicencia,
  type Licencia,
} from '@/domain/suscripcion';
import { supabase } from '@/lib/supabase';

type Contexto = {
  evaluacion: EvaluacionLicencia;
  licencia: Licencia | null;
  verificando: boolean;
  error: string | null;
  verificar: () => Promise<void>;
};

const ContextoSuscripcion = createContext<Contexto | null>(null);

function conTimeout<T>(promesa: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const temporizador = setTimeout(
      () => reject(new Error('Tiempo de espera agotado')),
      ms,
    );

    Promise.resolve(promesa).then(
      (valor) => {
        clearTimeout(temporizador);
        resolve(valor);
      },
      (error) => {
        clearTimeout(temporizador);
        reject(error);
      },
    );
  });
}

export function SuscripcionProvider({ children }: { children: ReactNode }) {
  const { sesion } = useAuth();
  const [licencia, setLicencia] = useState<Licencia | null>(null);
  const [evaluacion, setEvaluacion] =
    useState<EvaluacionLicencia>(LICENCIA_DESCONOCIDA);
  const [verificando, setVerificando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);

  const cuentaId = sesion?.user.id ?? null;

  const aplicar = useCallback((nueva: Licencia | null) => {
    setLicencia(nueva);
    setEvaluacion(evaluarLicencia(nueva, fechaLocalHoy()));
  }, []);

  const verificar = useCallback(async () => {
    if (!cuentaId || enCurso.current) return;
    enCurso.current = true;
    setVerificando(true);
    setError(null);

    try {
      const { data, error: errorRpc } = await conTimeout(
        supabase.rpc('estado_suscripcion'),
        5000,
      );

      if (errorRpc) throw new Error(errorRpc.message);

      const nueva = interpretarRespuestaSuscripcion(
        data,
        cuentaId,
        new Date().toISOString(),
      );

      aplicar(nueva);

      const db = await getDb();
      await guardarLicencia(db, nueva);
    } catch {
      // Sin red o sin respuesta válida: manda la última licencia guardada.
      const db = await getDb();
      const guardada = await leerLicencia(db, cuentaId);
      aplicar(guardada);
      setError('No se pudo verificar la suscripción.');
    } finally {
      setVerificando(false);
      enCurso.current = false;
    }
  }, [aplicar, cuentaId]);

  useEffect(() => {
    let activo = true;

    (async () => {
      if (!cuentaId) {
        aplicar(null);
        return;
      }

      const db = await getDb();
      const guardada = await leerLicencia(db, cuentaId);
      if (!activo) return;

      aplicar(guardada);
      await verificar();
    })();

    return () => {
      activo = false;
    };
  }, [aplicar, cuentaId, verificar]);

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active' && cuentaId) {
        void verificar();
      }
    });

    return () => suscripcion.remove();
  }, [cuentaId, verificar]);

  return (
    <ContextoSuscripcion.Provider
      value={{ evaluacion, licencia, verificando, error, verificar }}>
      {children}
    </ContextoSuscripcion.Provider>
  );
}

export function useSuscripcion(): Contexto {
  const contexto = useContext(ContextoSuscripcion);
  if (!contexto) {
    throw new Error(
      'useSuscripcion debe usarse dentro de SuscripcionProvider.',
    );
  }
  return contexto;
}
