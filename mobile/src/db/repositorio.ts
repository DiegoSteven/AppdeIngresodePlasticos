import type { SQLiteDatabase } from 'expo-sqlite';

import {
  claveMes,
  diasEnMes,
  fechaTexto,
  type Ambito,
  type ClaveConfig,
  type Config,
  type TipoAlerta,
  type TipoExcepcion,
} from '@/domain/calculos';

export const ahora = () => new Date().toISOString();

export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function rangoMes(anio: number, mes: number): [string, string] {
  return [fechaTexto(anio, mes, 1), fechaTexto(anio, mes, diasEnMes(anio, mes))];
}

// ---------------------------------------------------------------- Trabajadores

export interface Trabajador {
  id: string;
  nombre: string;
  cedula: string | null;
  telefono: string | null;
  fecha_ingreso: string | null;
  activo: number;
  observaciones: string | null;
}

export async function listarTrabajadores(db: SQLiteDatabase, incluirInactivos = true): Promise<Trabajador[]> {
  return db.getAllAsync<Trabajador>(
    `SELECT id, nombre, cedula, telefono, fecha_ingreso, activo, observaciones
       FROM trabajadores WHERE deleted = 0 ${incluirInactivos ? '' : 'AND activo = 1'}
      ORDER BY activo DESC, nombre COLLATE NOCASE`,
  );
}

export async function obtenerTrabajador(db: SQLiteDatabase, id: string): Promise<Trabajador | null> {
  return db.getFirstAsync<Trabajador>(
    'SELECT id, nombre, cedula, telefono, fecha_ingreso, activo, observaciones FROM trabajadores WHERE id = ?',
    [id],
  );
}

export async function guardarTrabajador(
  db: SQLiteDatabase,
  t: Omit<Trabajador, 'id'> & { id?: string },
): Promise<string> {
  const id = t.id ?? uuid();
  await db.runAsync(
    `INSERT INTO trabajadores (id, nombre, cedula, telefono, fecha_ingreso, activo, observaciones, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre, cedula = excluded.cedula,
       telefono = excluded.telefono, fecha_ingreso = excluded.fecha_ingreso, activo = excluded.activo,
       observaciones = excluded.observaciones, updated_at = excluded.updated_at`,
    [id, t.nombre.trim(), t.cedula, t.telefono, t.fecha_ingreso, t.activo, t.observaciones, ahora()],
  );
  return id;
}

// ---------------------------------------------------------------- Parámetros

export function refMes(anio: number, mes: number) {
  return claveMes(anio, mes);
}

export async function leerParametros(db: SQLiteDatabase, ambito: Ambito, ref = ''): Promise<Partial<Config>> {
  const filas = await db.getAllAsync<{ clave: string; valor: string }>(
    'SELECT clave, valor FROM parametros WHERE ambito = ? AND ref = ?',
    [ambito, ref],
  );
  const r: Record<string, unknown> = {};
  for (const f of filas) r[f.clave] = JSON.parse(f.valor);
  return r as Partial<Config>;
}

export async function leerParametrosTrabajadores(db: SQLiteDatabase): Promise<Record<string, Partial<Config>>> {
  const filas = await db.getAllAsync<{ ref: string; clave: string; valor: string }>(
    "SELECT ref, clave, valor FROM parametros WHERE ambito = 'TRABAJADOR'",
  );
  const r: Record<string, Record<string, unknown>> = {};
  for (const f of filas) (r[f.ref] ??= {})[f.clave] = JSON.parse(f.valor);
  return r as Record<string, Partial<Config>>;
}

/** valor undefined/null → se elimina y vuelve a heredar del nivel superior. */
export async function guardarParametro(
  db: SQLiteDatabase,
  ambito: Ambito,
  ref: string,
  clave: ClaveConfig,
  valor: unknown,
): Promise<void> {
  if (valor === undefined || valor === null) {
    await db.runAsync('DELETE FROM parametros WHERE ambito = ? AND ref = ? AND clave = ?', [ambito, ref, clave]);
    return;
  }
  await db.runAsync(
    `INSERT INTO parametros (id, ambito, ref, clave, valor, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(ambito, ref, clave) DO UPDATE SET valor = excluded.valor, updated_at = excluded.updated_at`,
    [uuid(), ambito, ref, clave, JSON.stringify(valor), ahora()],
  );
}

// ---------------------------------------------------------------- Calendario

export async function leerExcepciones(
  db: SQLiteDatabase,
  anio: number,
  mes: number,
): Promise<Record<string, TipoExcepcion>> {
  const [a, b] = rangoMes(anio, mes);
  const filas = await db.getAllAsync<{ fecha: string; tipo: TipoExcepcion }>(
    'SELECT fecha, tipo FROM excepciones_dia WHERE fecha BETWEEN ? AND ?',
    [a, b],
  );
  return Object.fromEntries(filas.map((f) => [f.fecha, f.tipo]));
}

export async function guardarExcepcion(db: SQLiteDatabase, fecha: string, tipo: TipoExcepcion | null) {
  if (!tipo) {
    await db.runAsync('DELETE FROM excepciones_dia WHERE fecha = ?', [fecha]);
    return;
  }
  await db.runAsync(
    `INSERT INTO excepciones_dia (id, fecha, tipo, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(fecha) DO UPDATE SET tipo = excluded.tipo, updated_at = excluded.updated_at`,
    [uuid(), fecha, tipo, ahora()],
  );
}

// ---------------------------------------------------------------- Ausencias

export interface Ausencia {
  id: string;
  trabajador_id: string;
  fecha: string;
  motivo: string | null;
}

export async function leerAusencias(db: SQLiteDatabase, anio: number, mes: number): Promise<Ausencia[]> {
  const [a, b] = rangoMes(anio, mes);
  return db.getAllAsync<Ausencia>(
    'SELECT id, trabajador_id, fecha, motivo FROM ausencias WHERE fecha BETWEEN ? AND ? ORDER BY fecha',
    [a, b],
  );
}

export async function agregarAusencia(db: SQLiteDatabase, trabajadorId: string, fecha: string, motivo: string) {
  await db.runAsync(
    `INSERT INTO ausencias (id, trabajador_id, fecha, motivo, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(trabajador_id, fecha) DO UPDATE SET motivo = excluded.motivo, updated_at = excluded.updated_at`,
    [uuid(), trabajadorId, fecha, motivo, ahora()],
  );
}

export async function borrarAusencia(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM ausencias WHERE id = ?', [id]);
}

// ---------------------------------------------------------------- Producción

export interface RegistroKg {
  trabajador_id: string;
  fecha: string;
  kg: number;
}

export async function leerProduccion(db: SQLiteDatabase, anio: number, mes: number): Promise<RegistroKg[]> {
  const [a, b] = rangoMes(anio, mes);
  return db.getAllAsync<RegistroKg>(
    'SELECT trabajador_id, fecha, kg FROM produccion WHERE fecha BETWEEN ? AND ? ORDER BY fecha',
    [a, b],
  );
}

/** Guarda los kg de un día. null = borrar el registro de ese trabajador. */
export async function guardarProduccionDia(
  db: SQLiteDatabase,
  fecha: string,
  valores: Record<string, number | null>,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [trabajadorId, kg] of Object.entries(valores)) {
      if (kg === null || kg <= 0) {
        await db.runAsync('DELETE FROM produccion WHERE trabajador_id = ? AND fecha = ?', [trabajadorId, fecha]);
      } else {
        await db.runAsync(
          `INSERT INTO produccion (id, trabajador_id, fecha, kg, updated_at) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(trabajador_id, fecha) DO UPDATE SET kg = excluded.kg, updated_at = excluded.updated_at`,
          [uuid(), trabajadorId, fecha, kg, ahora()],
        );
      }
    }
  });
}

/** Meses (YYYY-MM) en que el trabajador registró producción, del más reciente al más antiguo. */
export async function mesesConProduccion(db: SQLiteDatabase, trabajadorId: string): Promise<string[]> {
  const filas = await db.getAllAsync<{ p: string }>(
    'SELECT DISTINCT substr(fecha, 1, 7) AS p FROM produccion WHERE trabajador_id = ? ORDER BY p DESC',
    [trabajadorId],
  );
  return filas.map((f) => f.p);
}

// ---------------------------------------------------------------- Meses y pagos

export interface SnapshotMes {
  global: Partial<Config>;
  mes: Partial<Config>;
  trabajadores: Record<string, Partial<Config>>;
}

export interface Mes {
  id: string;
  cerrado: number;
  config_snapshot: string | null;
  cerrado_at: string | null;
}

export async function obtenerMes(db: SQLiteDatabase, anio: number, mes: number): Promise<Mes | null> {
  return db.getFirstAsync<Mes>('SELECT id, cerrado, config_snapshot, cerrado_at FROM meses WHERE id = ?', [
    claveMes(anio, mes),
  ]);
}

export interface FilaPago {
  trabajador_id: string;
  meta: number;
  acumulado: number;
  fecha_cumplimiento: string | null;
  dias_trabajados: number;
  descuento: number;
  pago_base: number;
  pago_excedente: number;
  pago_neto: number;
}

export async function cerrarMes(
  db: SQLiteDatabase,
  anio: number,
  mes: number,
  snapshot: SnapshotMes,
  pagos: FilaPago[],
): Promise<void> {
  const id = claveMes(anio, mes);
  const t = ahora();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO meses (id, anio, mes, cerrado, config_snapshot, cerrado_at, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET cerrado = 1, config_snapshot = excluded.config_snapshot,
         cerrado_at = excluded.cerrado_at, updated_at = excluded.updated_at`,
      [id, anio, mes, JSON.stringify(snapshot), t, t],
    );
    await db.runAsync('DELETE FROM pagos WHERE periodo = ?', [id]);
    for (const p of pagos) {
      await db.runAsync(
        `INSERT INTO pagos (id, periodo, trabajador_id, meta, acumulado, fecha_cumplimiento, dias_trabajados,
           descuento, pago_base, pago_excedente, pago_neto, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uuid(),
          id,
          p.trabajador_id,
          p.meta,
          p.acumulado,
          p.fecha_cumplimiento,
          p.dias_trabajados,
          p.descuento,
          p.pago_base,
          p.pago_excedente,
          p.pago_neto,
          t,
        ],
      );
    }
  });
}

export async function reabrirMes(db: SQLiteDatabase, anio: number, mes: number): Promise<void> {
  await db.runAsync('UPDATE meses SET cerrado = 0, updated_at = ? WHERE id = ?', [ahora(), claveMes(anio, mes)]);
}

// ---------------------------------------------------------------- Alertas

export interface Alerta {
  id: string;
  clave: string;
  tipo: TipoAlerta;
  trabajador_id: string | null;
  periodo: string;
  fecha: string;
  titulo: string;
  mensaje: string;
  leida: number;
}

/** Devuelve true si la alerta es nueva (la clave evita duplicados). */
export async function insertarAlerta(db: SQLiteDatabase, a: Omit<Alerta, 'id' | 'leida'>): Promise<boolean> {
  const r = await db.runAsync(
    `INSERT OR IGNORE INTO alertas (id, clave, tipo, trabajador_id, periodo, fecha, titulo, mensaje, leida, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [uuid(), a.clave, a.tipo, a.trabajador_id, a.periodo, a.fecha, a.titulo, a.mensaje, ahora()],
  );
  return r.changes > 0;
}

export async function listarAlertas(db: SQLiteDatabase, trabajadorId?: string, limite = 200): Promise<Alerta[]> {
  if (trabajadorId)
    return db.getAllAsync<Alerta>(
      'SELECT * FROM alertas WHERE trabajador_id = ? ORDER BY fecha DESC, updated_at DESC LIMIT ?',
      [trabajadorId, limite],
    );
  return db.getAllAsync<Alerta>('SELECT * FROM alertas ORDER BY fecha DESC, updated_at DESC LIMIT ?', [limite]);
}

export async function contarAlertasNoLeidas(db: SQLiteDatabase): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM alertas WHERE leida = 0');
  return r?.n ?? 0;
}

export async function marcarAlertasLeidas(db: SQLiteDatabase, id?: string) {
  if (id) await db.runAsync('UPDATE alertas SET leida = 1, updated_at = ? WHERE id = ?', [ahora(), id]);
  else await db.runAsync('UPDATE alertas SET leida = 1, updated_at = ? WHERE leida = 0', [ahora()]);
}
