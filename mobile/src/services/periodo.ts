import type { SQLiteDatabase } from 'expo-sqlite';

import {
  calcularTrabajador,
  claveMes,
  fechasLaborables,
  metaMensual,
  resolverConfig,
  type Config,
  type ResumenTrabajador,
  type TipoExcepcion,
} from '@/domain/calculos';
import {
  leerAusencias,
  leerExcepciones,
  leerParametros,
  leerParametrosTrabajadores,
  leerProduccion,
  listarTrabajadores,
  obtenerMes,
  refMes,
  type Ausencia,
  type SnapshotMes,
  type Trabajador,
} from '@/db/repositorio';

export interface DatosTrabajador {
  t: Trabajador;
  cfg: Config;
  /** Valores personalizados del trabajador (para mostrar "heredado" vs "propio") */
  propios: Partial<Config>;
  kg: Record<string, number>;
  ausencias: Ausencia[];
  r: ResumenTrabajador;
}

export interface DatosPeriodo {
  anio: number;
  mes: number;
  periodo: string;
  hoy: string;
  cerrado: boolean;
  /** Configuración efectiva del mes (Global + Mes) */
  cfg: Config;
  cfgGlobal: Config;
  paramsGlobal: Partial<Config>;
  paramsMes: Partial<Config>;
  excepciones: Record<string, TipoExcepcion>;
  laborables: string[];
  diasLaborables: number;
  meta: number;
  trabajadores: DatosTrabajador[];
  totalesDia: Record<string, number>;
  totalMes: number;
}

/** Reúne todo lo necesario para mostrar un mes y aplica las fórmulas a cada trabajador. */
export async function cargarPeriodo(db: SQLiteDatabase, anio: number, mes: number, hoy: string): Promise<DatosPeriodo> {
  const registroMes = await obtenerMes(db, anio, mes);
  const cerrado = registroMes?.cerrado === 1;

  let paramsGlobal: Partial<Config>;
  let paramsMes: Partial<Config>;
  let paramsTrab: Record<string, Partial<Config>>;
  if (cerrado && registroMes?.config_snapshot) {
    // Un mes cerrado conserva los valores con los que se pagó.
    const snap = JSON.parse(registroMes.config_snapshot) as SnapshotMes;
    paramsGlobal = snap.global;
    paramsMes = snap.mes;
    paramsTrab = snap.trabajadores;
  } else {
    [paramsGlobal, paramsMes, paramsTrab] = await Promise.all([
      leerParametros(db, 'GLOBAL'),
      leerParametros(db, 'MES', refMes(anio, mes)),
      leerParametrosTrabajadores(db),
    ]);
  }

  const [excepciones, ausencias, produccion, todos] = await Promise.all([
    leerExcepciones(db, anio, mes),
    leerAusencias(db, anio, mes),
    leerProduccion(db, anio, mes),
    listarTrabajadores(db, true),
  ]);

  const cfgGlobal = resolverConfig(paramsGlobal);
  const cfg = resolverConfig(paramsGlobal, paramsMes);
  const laborables = fechasLaborables(anio, mes, cfg.diasSemanaLaborables, excepciones);

  const kgPorTrab: Record<string, Record<string, number>> = {};
  const totalesDia: Record<string, number> = {};
  let totalMes = 0;
  for (const p of produccion) {
    (kgPorTrab[p.trabajador_id] ??= {})[p.fecha] = p.kg;
    totalesDia[p.fecha] = (totalesDia[p.fecha] ?? 0) + p.kg;
    totalMes += p.kg;
  }

  // Activos + inactivos que tienen producción en el mes (para no perder historial).
  const visibles = todos.filter((t) => t.activo === 1 || kgPorTrab[t.id]);

  const trabajadores: DatosTrabajador[] = visibles.map((t) => {
    const propios = paramsTrab[t.id] ?? {};
    const cfgT = resolverConfig(paramsGlobal, paramsMes, propios);
    const kg = kgPorTrab[t.id] ?? {};
    const aus = ausencias.filter((a) => a.trabajador_id === t.id);
    const r = calcularTrabajador({
      anio,
      mes,
      cfg: cfgT,
      excepciones,
      ausencias: aus.map((a) => a.fecha),
      kg,
      hoy,
    });
    return { t, cfg: cfgT, propios, kg, ausencias: aus, r };
  });

  return {
    anio,
    mes,
    periodo: claveMes(anio, mes),
    hoy,
    cerrado,
    cfg,
    cfgGlobal,
    paramsGlobal,
    paramsMes,
    excepciones,
    laborables,
    diasLaborables: laborables.length,
    meta: metaMensual(cfg, laborables.length),
    trabajadores,
    totalesDia,
    totalMes,
  };
}
