/**
 * Reglas de negocio del control de corte (sección 2 del documento de plan).
 * Funciones puras: sin acceso a base de datos ni a React, para poder probarlas
 * contra la hoja de cálculo original.
 *
 * Fechas: siempre texto 'YYYY-MM-DD' (hora local), así se evitan problemas de zona horaria.
 */

export type ModoMeta = 'DIAS' | 'FIJA';
export type ModoDescuento = 'HASTA_META' | 'TODOS' | 'NINGUNO';
export type ModoIncumplido = 'PROPORCIONAL' | 'NADA';
export type TipoExcepcion = 'SI' | 'NO';
export type Ambito = 'GLOBAL' | 'MES' | 'TRABAJADOR';
export type TipoAlerta =
  | 'META_CUMPLIDA'
  | 'HITO'
  | 'RIESGO'
  | 'KG_BAJO'
  | 'RECORDATORIO'
  | 'FIN_MES'
  | 'EQUIPO_COMPLETO';

export const TIPOS_ALERTA: TipoAlerta[] = [
  'META_CUMPLIDA',
  'HITO',
  'RIESGO',
  'KG_BAJO',
  'RECORDATORIO',
  'FIN_MES',
  'EQUIPO_COMPLETO',
];

export interface Config {
  // Producción y meta
  metaDiaria: number;
  modoMeta: ModoMeta;
  /** null = se usa la fórmula DíasLaborables × MetaDiaria */
  metaFijaMes: number | null;
  /** 1 = lunes … 7 = domingo */
  diasSemanaLaborables: number[];
  /** Si las ausencias en días laborables restan días a la meta individual */
  descontarAusencias: boolean;
  // Pago
  pagoMensual: number;
  costoAlmuerzo: number;
  modoDescuentoAlmuerzo: ModoDescuento;
  modoPagoIncumplido: ModoIncumplido;
  valorKgExcedente: number;
  moneda: string;
  // Simulador
  escenariosDias: number[];
  // Alertas
  hitosAvance: number[];
  /** null = igual a MetaDiaria */
  umbralKgBajo: number | null;
  horaRecordatorio: string;
  horaRiesgo: string;
  diasAvisoFinMes: number;
  alertasActivas: Record<TipoAlerta, boolean>;
}

export type ClaveConfig = keyof Config;

export const CONFIG_DEFECTO: Config = {
  metaDiaria: 600,
  modoMeta: 'DIAS',
  metaFijaMes: null,
  diasSemanaLaborables: [1, 2, 3, 4, 5],
  descontarAusencias: true,
  pagoMensual: 480,
  costoAlmuerzo: 3,
  modoDescuentoAlmuerzo: 'HASTA_META',
  modoPagoIncumplido: 'PROPORCIONAL',
  valorKgExcedente: 0,
  moneda: 'USD',
  escenariosDias: [10, 13, 15],
  hitosAvance: [50, 75, 90],
  umbralKgBajo: null,
  horaRecordatorio: '18:00',
  horaRiesgo: '17:00',
  diasAvisoFinMes: 3,
  alertasActivas: {
    META_CUMPLIDA: true,
    HITO: true,
    RIESGO: true,
    KG_BAJO: true,
    RECORDATORIO: true,
    FIN_MES: true,
    EQUIPO_COMPLETO: true,
  },
};

/** Qué variables se pueden personalizar en cada nivel. */
export const AMBITOS_POR_CLAVE: Record<ClaveConfig, Ambito[]> = {
  metaDiaria: ['GLOBAL', 'MES', 'TRABAJADOR'],
  modoMeta: ['GLOBAL', 'MES'],
  metaFijaMes: ['MES', 'TRABAJADOR'],
  diasSemanaLaborables: ['GLOBAL', 'MES'],
  descontarAusencias: ['GLOBAL', 'MES'],
  pagoMensual: ['GLOBAL', 'MES', 'TRABAJADOR'],
  costoAlmuerzo: ['GLOBAL', 'MES'],
  modoDescuentoAlmuerzo: ['GLOBAL', 'MES'],
  modoPagoIncumplido: ['GLOBAL', 'MES'],
  valorKgExcedente: ['GLOBAL', 'MES'],
  moneda: ['GLOBAL'],
  escenariosDias: ['GLOBAL'],
  hitosAvance: ['GLOBAL'],
  umbralKgBajo: ['GLOBAL'],
  horaRecordatorio: ['GLOBAL'],
  horaRiesgo: ['GLOBAL'],
  diasAvisoFinMes: ['GLOBAL'],
  alertasActivas: ['GLOBAL'],
};

function quitarIndefinidos(p: Partial<Config>): Partial<Config> {
  const r: Partial<Config> = {};
  for (const k of Object.keys(p) as ClaveConfig[]) {
    if (p[k] !== undefined) (r as Record<string, unknown>)[k] = p[k];
  }
  return r;
}

/** Prioridad: Trabajador > Mes > Global > valores por defecto. */
export function resolverConfig(
  global: Partial<Config>,
  mes: Partial<Config> = {},
  trabajador: Partial<Config> = {},
): Config {
  const cfg: Config = {
    ...CONFIG_DEFECTO,
    ...quitarIndefinidos(global),
    ...quitarIndefinidos(mes),
    ...quitarIndefinidos(trabajador),
  };
  cfg.alertasActivas = { ...CONFIG_DEFECTO.alertasActivas, ...(global.alertasActivas ?? {}) };
  // Una meta fija propia del trabajador se aplica siempre (sección 2.1.1).
  if (trabajador.metaFijaMes != null) cfg.modoMeta = 'FIJA';
  return cfg;
}

// ---------------------------------------------------------------- Fechas

export function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function claveMes(anio: number, mes: number): string {
  return `${anio}-${pad(mes)}`;
}

export function fechaTexto(anio: number, mes: number, dia: number): string {
  return `${anio}-${pad(mes)}-${pad(dia)}`;
}

export function hoyTexto(d: Date = new Date()): string {
  return fechaTexto(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function diasEnMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

export function diasDelMes(anio: number, mes: number): string[] {
  const n = diasEnMes(anio, mes);
  const r: string[] = [];
  for (let d = 1; d <= n; d++) r.push(fechaTexto(anio, mes, d));
  return r;
}

/** 1 = lunes … 7 = domingo (igual que WEEKDAY(fecha, 2) en la hoja). */
export function diaSemana(fecha: string): number {
  const [y, m, d] = fecha.split('-').map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return w === 0 ? 7 : w;
}

export function mesAnterior(anio: number, mes: number): { anio: number; mes: number } {
  return mes === 1 ? { anio: anio - 1, mes: 12 } : { anio, mes: mes - 1 };
}

export function mesSiguiente(anio: number, mes: number): { anio: number; mes: number } {
  return mes === 12 ? { anio: anio + 1, mes: 1 } : { anio, mes: mes + 1 };
}

// ---------------------------------------------------------------- Calendario

/** Laborable(d): "No" → 0, "Sí" → 1, si no según los días de la semana laborables. */
export function esLaborable(
  fecha: string,
  diasSemanaLaborables: number[],
  excepciones: Record<string, TipoExcepcion>,
): boolean {
  const e = excepciones[fecha];
  if (e === 'NO') return false;
  if (e === 'SI') return true;
  return diasSemanaLaborables.includes(diaSemana(fecha));
}

export function fechasLaborables(
  anio: number,
  mes: number,
  diasSemanaLaborables: number[],
  excepciones: Record<string, TipoExcepcion>,
): string[] {
  return diasDelMes(anio, mes).filter((f) => esLaborable(f, diasSemanaLaborables, excepciones));
}

/** Meta del mes a nivel general (sin ausencias ni valores de un trabajador). */
export function metaMensual(cfg: Config, diasLaborables: number): number {
  if (cfg.modoMeta === 'FIJA' && cfg.metaFijaMes != null) return cfg.metaFijaMes;
  return diasLaborables * cfg.metaDiaria;
}

// ---------------------------------------------------------------- Trabajador

export type Estado = 'SIN_META' | 'META_COMPLETA' | 'PENDIENTE';
export type Semaforo = 'CUMPLIO' | 'EN_CAMINO' | 'EN_RIESGO' | 'SIN_DATOS' | 'NO_CUMPLIO';

export interface EntradaTrabajador {
  anio: number;
  mes: number;
  cfg: Config;
  excepciones: Record<string, TipoExcepcion>;
  /** Fechas de ausencia del trabajador en el mes */
  ausencias: string[];
  /** kg por fecha */
  kg: Record<string, number>;
  /** Fecha de referencia para métricas de proyección */
  hoy: string;
}

export interface ResumenTrabajador {
  diasLaborables: number;
  ausenciasLaborables: number;
  meta: number;
  acumulado: number;
  faltante: number;
  excedente: number;
  avance: number;
  estado: Estado;
  diaCumplimiento: string | null;
  /** Días con kg > 0 hasta el día de cumplimiento (o todo el mes si no cumplió) */
  diasHastaMeta: number;
  /** Días con kg > 0 en todo el mes */
  diasAsistidos: number;
  diasDescuento: number;
  descuentoAlmuerzo: number;
  pagoBase: number;
  pagoExcedente: number;
  pagoNeto: number;
  // Métricas (sección 5)
  promedioDiario: number;
  diasRestantes: number;
  ritmoNecesario: number | null;
  diasParaCumplir: number | null;
  fechaProyectada: string | null;
  enRiesgo: boolean;
  semaforo: Semaforo;
  pagoProyectado: number | null;
}

export function redondear(n: number, dec = 2): number {
  const f = 10 ** dec;
  return Math.round(n * f) / f;
}

export function calcularTrabajador(e: EntradaTrabajador): ResumenTrabajador {
  const { cfg } = e;
  const laborables = fechasLaborables(e.anio, e.mes, cfg.diasSemanaLaborables, e.excepciones);
  const ausSet = new Set(e.ausencias);
  const ausenciasLaborables = laborables.filter((f) => ausSet.has(f)).length;
  const diasLaborables = laborables.length - (cfg.descontarAusencias ? ausenciasLaborables : 0);
  const meta = metaMensual(cfg, diasLaborables);

  let corrido = 0;
  let diaCumplimiento: string | null = null;
  let diasHastaMeta = 0;
  let diasAsistidos = 0;
  for (const f of diasDelMes(e.anio, e.mes)) {
    const kg = e.kg[f] ?? 0;
    if (kg <= 0) continue;
    diasAsistidos++;
    corrido += kg;
    if (diaCumplimiento === null) {
      diasHastaMeta++;
      if (meta > 0 && corrido >= meta) diaCumplimiento = f;
    }
  }
  const acumulado = redondear(corrido);
  const faltante = Math.max(0, redondear(meta - acumulado));
  const excedente = Math.max(0, redondear(acumulado - meta));
  const avance = meta > 0 ? acumulado / meta : 0;
  const cumplido = meta > 0 && acumulado >= meta;
  const estado: Estado = meta === 0 ? 'SIN_META' : cumplido ? 'META_COMPLETA' : 'PENDIENTE';

  const diasDescuento =
    cfg.modoDescuentoAlmuerzo === 'NINGUNO'
      ? 0
      : cfg.modoDescuentoAlmuerzo === 'TODOS'
        ? diasAsistidos
        : diasHastaMeta;
  const descuentoAlmuerzo = redondear(diasDescuento * cfg.costoAlmuerzo);
  const pagoBase = cumplido
    ? cfg.pagoMensual
    : cfg.modoPagoIncumplido === 'PROPORCIONAL'
      ? redondear(cfg.pagoMensual * Math.min(1, avance))
      : 0;
  const pagoExcedente = redondear(excedente * cfg.valorKgExcedente);
  const pagoNeto = redondear(pagoBase + pagoExcedente - descuentoAlmuerzo);

  // ---- Métricas y proyección
  const promedioDiario = diasAsistidos > 0 ? acumulado / diasAsistidos : 0;
  const futuros = laborables.filter(
    (f) => f > e.hoy && !(cfg.descontarAusencias && ausSet.has(f)),
  );
  const diasRestantes = futuros.length;
  const ritmoNecesario = cumplido ? 0 : diasRestantes > 0 ? faltante / diasRestantes : null;
  const diasParaCumplir = cumplido
    ? 0
    : promedioDiario > 0
      ? Math.ceil(faltante / promedioDiario)
      : null;
  const fechaProyectada = cumplido
    ? diaCumplimiento
    : diasParaCumplir != null && diasParaCumplir >= 1 && diasParaCumplir <= diasRestantes
      ? futuros[diasParaCumplir - 1]
      : null;
  const enRiesgo =
    !cumplido &&
    diasAsistidos > 0 &&
    (ritmoNecesario === null || ritmoNecesario > promedioDiario);
  const mesTerminado = diasRestantes === 0 && laborables.length > 0 && laborables[laborables.length - 1] <= e.hoy;
  const semaforo: Semaforo = cumplido
    ? 'CUMPLIO'
    : mesTerminado
      ? 'NO_CUMPLIO'
      : diasAsistidos === 0
        ? 'SIN_DATOS'
        : enRiesgo
          ? 'EN_RIESGO'
          : 'EN_CAMINO';

  let pagoProyectado: number | null = null;
  if (cumplido) pagoProyectado = pagoNeto;
  else if (diasParaCumplir != null && diasParaCumplir <= diasRestantes) {
    const dias =
      cfg.modoDescuentoAlmuerzo === 'NINGUNO' ? 0 : diasAsistidos + diasParaCumplir;
    pagoProyectado = redondear(cfg.pagoMensual - dias * cfg.costoAlmuerzo);
  }

  return {
    diasLaborables,
    ausenciasLaborables,
    meta,
    acumulado,
    faltante,
    excedente,
    avance,
    estado,
    diaCumplimiento,
    diasHastaMeta: cumplido ? diasHastaMeta : diasAsistidos,
    diasAsistidos,
    diasDescuento,
    descuentoAlmuerzo,
    pagoBase,
    pagoExcedente,
    pagoNeto,
    promedioDiario,
    diasRestantes,
    ritmoNecesario,
    diasParaCumplir,
    fechaProyectada,
    enRiesgo,
    semaforo,
    pagoProyectado,
  };
}

/** Hitos de avance (en %) alcanzados por un avance (0..1). */
export function hitosAlcanzados(avance: number, hitos: number[]): number[] {
  return hitos.filter((h) => avance * 100 >= h).sort((a, b) => a - b);
}

// ---------------------------------------------------------------- Simulador

export interface Escenario {
  n: number;
  kgDia: number;
  descuento: number;
  pagoNeto: number;
  diasLiberados: number;
  capacidadMes: number;
  costoPorKg: number;
}

export function simular(
  meta: number,
  diasLaborables: number,
  cfg: Pick<Config, 'pagoMensual' | 'costoAlmuerzo'>,
  escenarios: number[],
): Escenario[] {
  const ns = Array.from(new Set([...escenarios, diasLaborables]))
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
  return ns.map((n) => {
    const kgDia = meta / n;
    const descuento = n * cfg.costoAlmuerzo;
    const capacidadMes = kgDia * diasLaborables;
    return {
      n,
      kgDia,
      descuento,
      pagoNeto: cfg.pagoMensual - descuento,
      diasLiberados: Math.max(0, diasLaborables - n),
      capacidadMes,
      costoPorKg: capacidadMes > 0 ? cfg.pagoMensual / capacidadMes : 0,
    };
  });
}
