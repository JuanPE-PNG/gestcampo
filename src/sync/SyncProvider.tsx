import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { getDb } from '@/data/db-expo';
import { obtenerMeta } from '@/data/meta-repositorio';
import { contarPendientes } from '@/data/outbox-repositorio';

import {
  DispositivoBloqueadoError,
  ejecutarSincronizacion,
} from './sincronizar';

type Resultado = {
  ok: boolean;
  error?: string;
};

type Contexto = {
  pendientes: number;
  ultima: string | null;
  inicialHecha: boolean;
  sincronizando: boolean;
  error: string | null;
  sincronizar: () => Promise<Resultado>;
  refrescar: () => Promise<void>;
};

const ContextoSync = createContext<Contexto | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const [pendientes, setPendientes] = useState(0);
  const [ultima, setUltima] = useState<string | null>(null);
  const [inicialHecha, setInicialHecha] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refrescar = useCallback(async () => {
    const db = await getDb();
    const [cantidad, marca, backfill] = await Promise.all([
      contarPendientes(db),
      obtenerMeta(db, 'ultima_sincronizacion'),
      obtenerMeta(db, 'sync_backfill'),
    ]);
    setPendientes(cantidad);
    setUltima(marca);
    setInicialHecha(backfill === '1');
  }, []);

  useEffect(() => {
    let activo = true;

    (async () => {
      const db = await getDb();
      const [cantidad, marca, backfill] = await Promise.all([
        contarPendientes(db),
        obtenerMeta(db, 'ultima_sincronizacion'),
        obtenerMeta(db, 'sync_backfill'),
      ]);

      if (!activo) return;
      setPendientes(cantidad);
      setUltima(marca);
      setInicialHecha(backfill === '1');
    })();

    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') {
        void refrescar();
      }
    });

    return () => suscripcion.remove();
  }, [refrescar]);

  const sincronizar = useCallback(async (): Promise<Resultado> => {
    setSincronizando(true);
    setError(null);

    try {
      const resultado = await ejecutarSincronizacion();
      setPendientes(resultado.pendientes);
      setUltima(resultado.ultima);
      setInicialHecha(true);
      return { ok: true };
    } catch (e) {
      const mensaje =
        e instanceof DispositivoBloqueadoError
          ? 'La cuenta está activa en otro teléfono.'
          : e instanceof Error
            ? e.message
            : 'No se pudo sincronizar.';

      setError(mensaje);
      await refrescar();
      return { ok: false, error: mensaje };
    } finally {
      setSincronizando(false);
    }
  }, [refrescar]);

  return (
    <ContextoSync.Provider
      value={{
        pendientes,
        ultima,
        inicialHecha,
        sincronizando,
        error,
        sincronizar,
        refrescar,
      }}>
      {children}
    </ContextoSync.Provider>
  );
}

export function useSync(): Contexto {
  const contexto = useContext(ContextoSync);
  if (!contexto) {
    throw new Error('useSync debe usarse dentro de SyncProvider.');
  }
  return contexto;
}
