// Pruebas de las fórmulas contra la hoja "octubre" del Excel original.
// Ejecutar con:  npm test   (usa el runner nativo de Node 22+ con soporte de TypeScript)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFIG_DEFECTO,
  calcularTrabajador,
  diaSemana,
  esLaborable,
  fechasLaborables,
  hitosAlcanzados,
  metaMensual,
  resolverConfig,
  simular,
} from './calculos.ts';

const OCT = { anio: 2026, mes: 10 };

test('octubre 2026 tiene 22 días laborables y meta de 13 200 kg', () => {
  const lab = fechasLaborables(2026, 10, CONFIG_DEFECTO.diasSemanaLaborables, {});
  assert.equal(lab.length, 22);
  assert.equal(metaMensual(CONFIG_DEFECTO, lab.length), 13200);
});

test('día de la semana igual a WEEKDAY(fecha,2)', () => {
  assert.equal(diaSemana('2026-10-01'), 4); // jueves
  assert.equal(diaSemana('2026-10-04'), 7); // domingo
});

test('excepciones: "No" quita un día, "Sí" agrega uno, sábado laborable', () => {
  const dias = CONFIG_DEFECTO.diasSemanaLaborables;
  assert.equal(esLaborable('2026-10-01', dias, { '2026-10-01': 'NO' }), false);
  assert.equal(esLaborable('2026-10-03', dias, { '2026-10-03': 'SI' }), true);
  assert.equal(fechasLaborables(2026, 10, [1, 2, 3, 4, 5, 6], {}).length, 27);
  assert.equal(fechasLaborables(2026, 10, dias, { '2026-10-09': 'NO' }).length, 21);
});

test('trabajador del Excel: 13 243 kg, excedente 43, cumple el 30/10 en 3 días', () => {
  const r = calcularTrabajador({
    ...OCT,
    cfg: CONFIG_DEFECTO,
    excepciones: {},
    ausencias: [],
    kg: { '2026-10-28': 7992, '2026-10-29': 4618, '2026-10-30': 633 },
    hoy: '2026-10-31',
  });
  assert.equal(r.meta, 13200);
  assert.equal(r.acumulado, 13243);
  assert.equal(r.faltante, 0);
  assert.equal(r.excedente, 43);
  assert.equal(r.estado, 'META_COMPLETA');
  assert.equal(r.diaCumplimiento, '2026-10-30');
  assert.equal(r.diasHastaMeta, 3);
  assert.equal(r.descuentoAlmuerzo, 9);
  assert.equal(r.pagoNeto, 471);
  assert.equal(r.semaforo, 'CUMPLIO');
});

test('meta cumplida en 10 días → 480 − 30 = 450', () => {
  const kg: Record<string, number> = {};
  const lab = fechasLaborables(2026, 10, CONFIG_DEFECTO.diasSemanaLaborables, {});
  lab.slice(0, 10).forEach((f) => (kg[f] = 1320));
  lab.slice(10, 12).forEach((f) => (kg[f] = 500)); // días después de cumplir no descuentan
  const r = calcularTrabajador({ ...OCT, cfg: CONFIG_DEFECTO, excepciones: {}, ausencias: [], kg, hoy: '2026-10-31' });
  assert.equal(r.diaCumplimiento, lab[9]);
  assert.equal(r.diasHastaMeta, 10);
  assert.equal(r.descuentoAlmuerzo, 30);
  assert.equal(r.pagoNeto, 450);
  assert.equal(r.diasAsistidos, 12);
});

test('modo de descuento TODOS y pago del excedente', () => {
  const kg: Record<string, number> = {};
  const lab = fechasLaborables(2026, 10, CONFIG_DEFECTO.diasSemanaLaborables, {});
  lab.slice(0, 12).forEach((f) => (kg[f] = 1200)); // 14 400 kg
  const cfg = resolverConfig({ modoDescuentoAlmuerzo: 'TODOS', valorKgExcedente: 0.05 });
  const r = calcularTrabajador({ ...OCT, cfg, excepciones: {}, ausencias: [], kg, hoy: '2026-10-31' });
  assert.equal(r.excedente, 1200);
  assert.equal(r.descuentoAlmuerzo, 36);
  assert.equal(r.pagoExcedente, 60);
  assert.equal(r.pagoNeto, 480 + 60 - 36);
});

test('no cumple: proporcional o nada', () => {
  const kg = { '2026-10-01': 6600 };
  const base = { ...OCT, excepciones: {}, ausencias: [], kg, hoy: '2026-10-31' };
  const prop = calcularTrabajador({ ...base, cfg: CONFIG_DEFECTO });
  assert.equal(prop.estado, 'PENDIENTE');
  assert.equal(prop.pagoBase, 240);
  assert.equal(prop.pagoNeto, 237);
  assert.equal(prop.semaforo, 'NO_CUMPLIO');
  const nada = calcularTrabajador({ ...base, cfg: resolverConfig({ modoPagoIncumplido: 'NADA' }) });
  assert.equal(nada.pagoBase, 0);
});

test('ausencias descuentan días de la meta individual', () => {
  const r = calcularTrabajador({
    ...OCT,
    cfg: CONFIG_DEFECTO,
    excepciones: {},
    ausencias: ['2026-10-05', '2026-10-06', '2026-10-04'], // el domingo no cuenta
    kg: {},
    hoy: '2026-10-01',
  });
  assert.equal(r.diasLaborables, 20);
  assert.equal(r.meta, 12000);
});

test('prioridad Trabajador > Mes > Global y meta fija del trabajador', () => {
  const cfg = resolverConfig({ metaDiaria: 500 }, { metaDiaria: 550 }, { pagoMensual: 500 });
  assert.equal(cfg.metaDiaria, 550);
  assert.equal(cfg.pagoMensual, 500);
  const fija = resolverConfig({}, {}, { metaFijaMes: 10000 });
  assert.equal(metaMensual(fija, 22), 10000);
  // meta fija del mes solo aplica en modo FIJA
  assert.equal(metaMensual(resolverConfig({}, { metaFijaMes: 9000 }), 22), 13200);
  assert.equal(metaMensual(resolverConfig({}, { metaFijaMes: 9000, modoMeta: 'FIJA' }), 22), 9000);
});

test('métricas de proyección y riesgo', () => {
  const kg: Record<string, number> = {};
  const lab = fechasLaborables(2026, 10, CONFIG_DEFECTO.diasSemanaLaborables, {});
  lab.slice(0, 10).forEach((f) => (kg[f] = 400)); // 4 000 kg en 10 días
  const hoy = lab[9];
  const r = calcularTrabajador({ ...OCT, cfg: CONFIG_DEFECTO, excepciones: {}, ausencias: [], kg, hoy });
  assert.equal(r.promedioDiario, 400);
  assert.equal(r.diasRestantes, 12);
  assert.equal(r.faltante, 9200);
  assert.ok(Math.abs((r.ritmoNecesario ?? 0) - 9200 / 12) < 1e-9);
  assert.equal(r.diasParaCumplir, 23);
  assert.equal(r.enRiesgo, true);
  assert.equal(r.semaforo, 'EN_RIESGO');
  assert.equal(r.fechaProyectada, null);
});

test('hitos de avance', () => {
  assert.deepEqual(hitosAlcanzados(0.8, [50, 75, 90]), [50, 75]);
});

test('simulador reproduce la tabla del documento', () => {
  const rows = simular(13200, 22, CONFIG_DEFECTO, [10, 13, 15]);
  assert.deepEqual(rows.map((r) => r.n), [10, 13, 15, 22]);
  assert.deepEqual(rows.map((r) => r.pagoNeto), [450, 441, 435, 414]);
  assert.equal(rows[0].kgDia, 1320);
  assert.equal(Math.round(rows[1].kgDia), 1015);
  assert.equal(rows[3].diasLiberados, 0);
  assert.equal(Math.round(rows[0].capacidadMes), 29040);
  assert.ok(Math.abs(rows[3].costoPorKg - 480 / 13200) < 1e-9);
});
