import type { SQLiteDatabase } from 'expo-sqlite';

import { guardarProduccionDia, guardarTrabajador } from '@/db/repositorio';

/** Carga los trabajadores y kilos de la hoja "octubre" del Excel para validar la app. */
export async function cargarDatosEjemplo(db: SQLiteDatabase): Promise<void> {
  const nombres = ['Jose', 'Carlos', 'Angel', 'Shirley', 'Belen'];
  const ids: string[] = [];
  for (const nombre of nombres) {
    ids.push(
      await guardarTrabajador(db, {
        nombre,
        cedula: null,
        telefono: null,
        fecha_ingreso: '2026-10-01',
        activo: 1,
        observaciones: 'Dato de ejemplo (hoja octubre)',
      }),
    );
  }
  await guardarProduccionDia(db, '2026-10-28', { [ids[0]]: 7992 });
  await guardarProduccionDia(db, '2026-10-29', { [ids[0]]: 4618 });
  await guardarProduccionDia(db, '2026-10-30', { [ids[0]]: 633 });
}
