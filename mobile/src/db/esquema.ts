import type { SQLiteDatabase } from 'expo-sqlite';

export const NOMBRE_BD = 'control-corte.db';
const VERSION_BD = 1;

/**
 * Migraciones con PRAGMA user_version. Todas las tablas usan id UUID y updated_at
 * para poder sincronizar con el servidor en la Etapa 2.
 */
export async function migrar(db: SQLiteDatabase): Promise<void> {
  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = fila?.user_version ?? 0;
  if (version >= VERSION_BD) return;

  if (version === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS trabajadores (
        id TEXT PRIMARY KEY NOT NULL,
        nombre TEXT NOT NULL,
        cedula TEXT,
        telefono TEXT,
        fecha_ingreso TEXT,
        activo INTEGER NOT NULL DEFAULT 1,
        observaciones TEXT,
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0
      );

      -- Variables configurables: ambito GLOBAL (ref ''), MES (ref 'YYYY-MM') o TRABAJADOR (ref = id)
      CREATE TABLE IF NOT EXISTS parametros (
        id TEXT PRIMARY KEY NOT NULL,
        ambito TEXT NOT NULL CHECK (ambito IN ('GLOBAL','MES','TRABAJADOR')),
        ref TEXT NOT NULL DEFAULT '',
        clave TEXT NOT NULL,
        valor TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (ambito, ref, clave)
      );

      CREATE TABLE IF NOT EXISTS meses (
        id TEXT PRIMARY KEY NOT NULL, -- 'YYYY-MM'
        anio INTEGER NOT NULL,
        mes INTEGER NOT NULL,
        cerrado INTEGER NOT NULL DEFAULT 0,
        config_snapshot TEXT,
        cerrado_at TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS excepciones_dia (
        id TEXT PRIMARY KEY NOT NULL,
        fecha TEXT NOT NULL UNIQUE,
        tipo TEXT NOT NULL CHECK (tipo IN ('SI','NO')),
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS ausencias (
        id TEXT PRIMARY KEY NOT NULL,
        trabajador_id TEXT NOT NULL REFERENCES trabajadores(id),
        fecha TEXT NOT NULL,
        motivo TEXT,
        updated_at TEXT NOT NULL,
        UNIQUE (trabajador_id, fecha)
      );

      CREATE TABLE IF NOT EXISTS produccion (
        id TEXT PRIMARY KEY NOT NULL,
        trabajador_id TEXT NOT NULL REFERENCES trabajadores(id),
        fecha TEXT NOT NULL,
        kg REAL NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (trabajador_id, fecha)
      );
      CREATE INDEX IF NOT EXISTS idx_produccion_fecha ON produccion (fecha);

      CREATE TABLE IF NOT EXISTS pagos (
        id TEXT PRIMARY KEY NOT NULL,
        periodo TEXT NOT NULL,
        trabajador_id TEXT NOT NULL REFERENCES trabajadores(id),
        meta REAL NOT NULL,
        acumulado REAL NOT NULL,
        fecha_cumplimiento TEXT,
        dias_trabajados INTEGER NOT NULL,
        descuento REAL NOT NULL,
        pago_base REAL NOT NULL,
        pago_excedente REAL NOT NULL,
        pago_neto REAL NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (periodo, trabajador_id)
      );

      CREATE TABLE IF NOT EXISTS alertas (
        id TEXT PRIMARY KEY NOT NULL,
        clave TEXT NOT NULL UNIQUE, -- evita alertas repetidas
        tipo TEXT NOT NULL,
        trabajador_id TEXT,
        periodo TEXT NOT NULL,
        fecha TEXT NOT NULL,
        titulo TEXT NOT NULL,
        mensaje TEXT NOT NULL,
        leida INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );
    `);
    version = 1;
  }

  await db.execAsync(`PRAGMA user_version = ${VERSION_BD}`);
}
