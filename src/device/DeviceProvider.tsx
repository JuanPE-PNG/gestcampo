import * as Crypto from 'expo-crypto';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { getDb } from '@/data/db-expo';
import { obtenerDeviceId } from '@/data/dispositivo';
import { guardarMeta, obtenerMeta } from '@/data/meta-repositorio';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/auth/AuthProvider';

import { NOMBRE_DISPOSITIVO } from './nombre';
import {
  interpretarEstadoDispositivo,
  type EstadoDispositivo,
} from './estado';

const CLAVE_ESTADO = 'dispositivo_estado';

type EstadoProvider = 'cargando' | EstadoDispositivo;

type Contexto = {
  estado: EstadoProvider;
  nombreDispositivo: string;
  nombreOtro: string | null;
  verificar: () => Promise<void>;
  transferir: () => Promise<void>;
};

const ContextoDevice = createContext<Contexto | null>(null);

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

async function obtenerIdDispositivo(): Promise<string> {
  const db = await getDb();
  return obtenerDeviceId(db, () => Crypto.randomUUID());
}

async function consultarEstado(): Promise<{
  estado: EstadoDispositivo;
  nombreOtro: string | null;
}> {
  const deviceId = await obtenerIdDispositivo();

  const { data, error } = await conTimeout(
    supabase.rpc('registrar_dispositivo', {
      p_device_id: deviceId,
      p_nombre: NOMBRE_DISPOSITIVO,
    }),
    5000,
  );

  if (error) throw new Error(error.message);

  return interpretarEstadoDispositivo(data);
}

export function DeviceProvider({ children }: { children: ReactNode }) {
  const { sesion } = useAuth();
  const [estado, setEstado] = useState<EstadoProvider>(
    sesion ? 'cargando' : 'activo',
  );
  const [nombreOtro, setNombreOtro] = useState<string | null>(null);
  const enCurso = useRef(false);

  const verificar = useCallback(async () => {
    if (enCurso.current) return;
    enCurso.current = true;

    try {
      const resultado = await consultarEstado();
      setEstado(resultado.estado);
      setNombreOtro(resultado.nombreOtro);

      const db = await getDb();
      await guardarMeta(db, CLAVE_ESTADO, resultado.estado);
    } catch {
      // Sin red: se usa el último estado conocido. Si nunca se verificó,
      // se deja activo para no bloquear el trabajo en el campo.
      const db = await getDb();
      const anterior = await obtenerMeta(db, CLAVE_ESTADO);
      setEstado(anterior === 'otro' ? 'otro' : 'activo');
    } finally {
      enCurso.current = false;
    }
  }, []);

  useEffect(() => {
    if (!sesion) return;

    let activo = true;

    (async () => {
      if (enCurso.current) return;
      enCurso.current = true;

      try {
        const resultado = await consultarEstado();
        if (!activo) return;
        setEstado(resultado.estado);
        setNombreOtro(resultado.nombreOtro);

        const db = await getDb();
        await guardarMeta(db, CLAVE_ESTADO, resultado.estado);
      } catch {
        if (!activo) return;
        const db = await getDb();
        const anterior = await obtenerMeta(db, CLAVE_ESTADO);
        setEstado(anterior === 'otro' ? 'otro' : 'activo');
      } finally {
        enCurso.current = false;
      }
    })();

    return () => {
      activo = false;
    };
  }, [sesion]);

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estadoApp) => {
      if (estadoApp === 'active' && sesion) {
        void verificar();
      }
    });

    return () => suscripcion.remove();
  }, [sesion, verificar]);

  const transferir = useCallback(async () => {
    const deviceId = await obtenerIdDispositivo();

    const { error } = await supabase.rpc('transferir_dispositivo', {
      p_device_id: deviceId,
      p_nombre: NOMBRE_DISPOSITIVO,
    });

    if (error) throw new Error(error.message);

    setEstado('activo');
    setNombreOtro(null);

    const db = await getDb();
    await guardarMeta(db, CLAVE_ESTADO, 'activo');
  }, []);

  return (
    <ContextoDevice.Provider
      value={{
        estado,
        nombreDispositivo: NOMBRE_DISPOSITIVO,
        nombreOtro,
        verificar,
        transferir,
      }}>
      {children}
    </ContextoDevice.Provider>
  );
}

export function useDevice(): Contexto {
  const contexto = useContext(ContextoDevice);
  if (!contexto) {
    throw new Error('useDevice debe usarse dentro de DeviceProvider.');
  }
  return contexto;
}
