import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { diasDelMes } from '@/domain/calculos';
import type { DatosPeriodo } from './periodo';

function celda(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  const t = typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : v;
  return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

const fila = (vals: (string | number | null | undefined)[]) => vals.map(celda).join(';');

/** CSV (separador ;, compatible con Excel en español): resumen/pago y kg por día. */
export function generarCsv(d: DatosPeriodo): string {
  const lineas: string[] = [];
  lineas.push(fila(['Control de corte', d.periodo, d.cerrado ? 'CERRADO' : 'ABIERTO']));
  lineas.push(fila(['Días laborables', d.diasLaborables, 'Meta diaria', d.cfg.metaDiaria, 'Meta mensual', d.meta]));
  lineas.push('');
  lineas.push(
    fila([
      'Trabajador',
      'Meta kg',
      'Acumulado kg',
      'Faltante kg',
      'Excedente kg',
      'Avance %',
      'Estado',
      'Día cumplimiento',
      'Días descontados',
      'Descuento almuerzo',
      'Pago base',
      'Pago excedente',
      'Pago neto',
    ]),
  );
  for (const { t, r } of d.trabajadores) {
    lineas.push(
      fila([
        t.nombre,
        r.meta,
        r.acumulado,
        r.faltante,
        r.excedente,
        r.avance * 100,
        r.estado,
        r.diaCumplimiento,
        r.diasDescuento,
        r.descuentoAlmuerzo,
        r.pagoBase,
        r.pagoExcedente,
        r.pagoNeto,
      ]),
    );
  }
  lineas.push('');
  lineas.push(fila(['Fecha', 'Laborable', ...d.trabajadores.map((x) => x.t.nombre), 'Total diario kg']));
  for (const f of diasDelMes(d.anio, d.mes)) {
    lineas.push(
      fila([
        f,
        d.laborables.includes(f) ? 1 : 0,
        ...d.trabajadores.map((x) => x.kg[f] ?? null),
        d.totalesDia[f] ?? 0,
      ]),
    );
  }
  return '﻿' + lineas.join('\n');
}

export async function compartirCsv(d: DatosPeriodo): Promise<void> {
  if (Platform.OS === 'web') throw new Error('Exportar no está disponible en la versión web.');
  const archivo = new File(Paths.cache, `control-corte-${d.periodo}.csv`);
  if (archivo.exists) archivo.delete();
  archivo.create();
  await archivo.write(generarCsv(d));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Compartir no está disponible en este dispositivo.');
  await Sharing.shareAsync(archivo.uri, { mimeType: 'text/csv', dialogTitle: `Control de corte ${d.periodo}` });
}
