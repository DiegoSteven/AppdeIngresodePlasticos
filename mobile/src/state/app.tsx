import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

import { hoyTexto, mesAnterior, mesSiguiente } from '@/domain/calculos';
import { cargarPeriodo, type DatosPeriodo } from '@/services/periodo';

interface EstadoApp {
  anio: number;
  mes: number;
  irMesAnterior: () => void;
  irMesSiguiente: () => void;
  /** Se incrementa cada vez que cambian datos, para que las pantallas recarguen. */
  version: number;
  refrescar: () => void;
}

const Ctx = createContext<EstadoApp | null>(null);

export function ProveedorApp({ children }: { children: ReactNode }) {
  const hoy = new Date();
  const [periodo, setPeriodo] = useState({ anio: hoy.getFullYear(), mes: hoy.getMonth() + 1 });
  const [version, setVersion] = useState(0);
  const valor: EstadoApp = {
    anio: periodo.anio,
    mes: periodo.mes,
    irMesAnterior: () => setPeriodo((p) => mesAnterior(p.anio, p.mes)),
    irMesSiguiente: () => setPeriodo((p) => mesSiguiente(p.anio, p.mes)),
    version,
    refrescar: () => setVersion((v) => v + 1),
  };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useApp(): EstadoApp {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp fuera de ProveedorApp');
  return c;
}

/** Datos del mes seleccionado; se recargan al enfocar la pantalla o cuando cambian datos. */
export function usePeriodo(): { datos: DatosPeriodo | null; recargar: () => Promise<DatosPeriodo> } {
  const db = useSQLiteContext();
  const { anio, mes, version } = useApp();
  const [datos, setDatos] = useState<DatosPeriodo | null>(null);

  const recargar = useCallback(async () => {
    const d = await cargarPeriodo(db, anio, mes, hoyTexto());
    setDatos(d);
    return d;
  }, [db, anio, mes]);

  useFocusEffect(
    useCallback(() => {
      let vivo = true;
      cargarPeriodo(db, anio, mes, hoyTexto()).then((d) => vivo && setDatos(d));
      return () => {
        vivo = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [db, anio, mes, version]),
  );

  return { datos, recargar };
}
