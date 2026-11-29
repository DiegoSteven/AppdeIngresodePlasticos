import type { SQLiteDatabase } from 'expo-sqlite';

import { hitosAlcanzados, type TipoAlerta } from '@/domain/calculos';
import { insertarAlerta, type Alerta } from '@/db/repositorio';
import { dias, dinero, fecha, fechaCorta, kg, nombreMes, pct } from '@/ui/tema';
import { notificar } from './notificaciones';
import type { DatosPeriodo } from './periodo';

type NuevaAlerta = Omit<Alerta, 'id' | 'leida'>;

export const NOMBRE_ALERTA: Record<TipoAlerta, string> = {
  META_CUMPLIDA: 'Meta cumplida',
  HITO: 'Hito de avance',
  RIESGO: 'Trabajador en riesgo',
  KG_BAJO: 'Día con bajo rendimiento',
  RECORDATORIO: 'Recordatorio de registro',
  FIN_MES: 'Fin de mes cerca',
  EQUIPO_COMPLETO: 'Equipo completo',
};

/** Guarda la alerta (si no existía) y lanza la notificación si ese tipo está activo. */
async function emitir(db: SQLiteDatabase, d: DatosPeriodo, a: NuevaAlerta, nuevas: NuevaAlerta[]) {
  if (!d.cfgGlobal.alertasActivas[a.tipo]) return;
  const esNueva = await insertarAlerta(db, a);
  if (!esNueva) return;
  nuevas.push(a);
  await notificar(a.titulo, a.mensaje);
}

/**
 * Se ejecuta después de guardar los kg de un día: meta cumplida, hitos, kg bajo y equipo completo.
 * Devuelve las alertas nuevas para mostrarlas en pantalla.
 */
export async function evaluarTrasRegistro(db: SQLiteDatabase, d: DatosPeriodo, fechaRegistro: string) {
  const nuevas: NuevaAlerta[] = [];
  if (d.cerrado) return nuevas;
  const { periodo } = d;
  const moneda = d.cfg.moneda;

  for (const { t, r, kg: kgDia, cfg } of d.trabajadores) {
    if (r.estado === 'META_COMPLETA') {
      await emitir(
        db,
        d,
        {
          clave: `META:${t.id}:${periodo}`,
          tipo: 'META_CUMPLIDA',
          trabajador_id: t.id,
          periodo,
          fecha: r.diaCumplimiento ?? fechaRegistro,
          titulo: `🎉 ${t.nombre} cumplió la meta`,
          mensaje:
            `Completó ${kg(r.meta)} el ${fecha(r.diaCumplimiento)} en ${dias(r.diasHastaMeta)} de trabajo. ` +
            `Pago: ${dinero(r.pagoBase, moneda)} − almuerzo ${dinero(r.descuentoAlmuerzo, moneda)}` +
            (r.pagoExcedente > 0 ? ` + excedente ${dinero(r.pagoExcedente, moneda)}` : '') +
            ` = ${dinero(r.pagoNeto, moneda)}.`,
        },
        nuevas,
      );
    } else {
      // Solo el hito más alto alcanzado genera notificación; los menores se registran sin repetir.
      const hitos = hitosAlcanzados(r.avance, cfg.hitosAvance);
      for (let i = 0; i < hitos.length; i++) {
        const h = hitos[i];
        const a: NuevaAlerta = {
          clave: `HITO:${h}:${t.id}:${periodo}`,
          tipo: 'HITO',
          trabajador_id: t.id,
          periodo,
          fecha: fechaRegistro,
          titulo: `${t.nombre} llegó al ${h} % de la meta`,
          mensaje: `Lleva ${kg(r.acumulado)} de ${kg(r.meta)} (${pct(r.avance)}). Faltan ${kg(r.faltante)}.`,
        };
        if (i === hitos.length - 1) await emitir(db, d, a, nuevas);
        else if (d.cfgGlobal.alertasActivas.HITO) await insertarAlerta(db, a);
      }
    }

    const kgHoy = kgDia[fechaRegistro];
    const umbral = cfg.umbralKgBajo ?? cfg.metaDiaria;
    if (kgHoy != null && kgHoy > 0 && kgHoy < umbral) {
      await emitir(
        db,
        d,
        {
          clave: `BAJO:${t.id}:${fechaRegistro}`,
          tipo: 'KG_BAJO',
          trabajador_id: t.id,
          periodo,
          fecha: fechaRegistro,
          titulo: `Bajo rendimiento: ${t.nombre}`,
          mensaje: `El ${fecha(fechaRegistro)} produjo ${kg(kgHoy)}, por debajo de ${kg(umbral)}.`,
        },
        nuevas,
      );
    }
  }

  const activos = d.trabajadores.filter((x) => x.t.activo === 1);
  if (activos.length > 0 && activos.every((x) => x.r.estado === 'META_COMPLETA')) {
    await emitir(
      db,
      d,
      {
        clave: `EQUIPO:${periodo}`,
        tipo: 'EQUIPO_COMPLETO',
        trabajador_id: null,
        periodo,
        fecha: fechaRegistro,
        titulo: '✅ Todo el equipo cumplió la meta',
        mensaje: `Los ${activos.length} trabajadores completaron la meta de ${nombreMes(d.anio, d.mes)}. El mes está listo para cerrar y pagar.`,
      },
      nuevas,
    );
  }
  return nuevas;
}

function horaPasada(hora: string, ahora: Date): boolean {
  const [h, m] = hora.split(':').map(Number);
  return ahora.getHours() * 60 + ahora.getMinutes() >= h * 60 + (m || 0);
}

/**
 * Alertas que dependen del día: trabajador en riesgo, fin de mes y día sin registro.
 * Se evalúan al abrir la app (en la Etapa 2 las evalúa el servidor con un cron).
 */
export async function evaluarDiarias(db: SQLiteDatabase, d: DatosPeriodo, ahora = new Date()) {
  const nuevas: NuevaAlerta[] = [];
  if (d.cerrado || !d.periodo || !d.hoy.startsWith(d.periodo)) return nuevas;
  const { periodo, hoy, cfgGlobal } = d;

  if (horaPasada(cfgGlobal.horaRiesgo, ahora)) {
    for (const { t, r } of d.trabajadores) {
      if (t.activo !== 1 || !r.enRiesgo) continue;
      await emitir(
        db,
        d,
        {
          clave: `RIESGO:${t.id}:${hoy}`,
          tipo: 'RIESGO',
          trabajador_id: t.id,
          periodo,
          fecha: hoy,
          titulo: `⚠️ ${t.nombre} está en riesgo de no cumplir`,
          mensaje:
            `Promedio ${kg(r.promedioDiario)}/día; necesita ${r.ritmoNecesario == null ? '—' : kg(r.ritmoNecesario)}/día ` +
            `en ${r.diasRestantes === 1 ? 'el último día laborable' : `los ${r.diasRestantes} días laborables restantes`}. Faltan ${kg(r.faltante)}.`,
        },
        nuevas,
      );
    }
  }

  const restantes = d.laborables.filter((f) => f > hoy).length;
  const pendientes = d.trabajadores.filter((x) => x.t.activo === 1 && x.r.estado === 'PENDIENTE');
  if (restantes <= cfgGlobal.diasAvisoFinMes && pendientes.length > 0) {
    await emitir(
      db,
      d,
      {
        clave: `FIN:${periodo}:${hoy}`,
        tipo: 'FIN_MES',
        trabajador_id: null,
        periodo,
        fecha: hoy,
        titulo: restantes === 0 ? 'Último día laborable del mes' : restantes === 1 ? 'Queda 1 día laborable' : `Quedan ${restantes} días laborables`,
        mensaje: `Pendientes: ${pendientes.map((x) => `${x.t.nombre} (faltan ${kg(x.r.faltante)})`).join(', ')}.`,
      },
      nuevas,
    );
  }

  const laborableHoy = d.laborables.includes(hoy);
  const sinRegistro = !d.totalesDia[hoy];
  if (laborableHoy && sinRegistro && horaPasada(cfgGlobal.horaRecordatorio, ahora)) {
    // Solo se guarda en el centro de alertas; la notificación diaria ya la programa el sistema.
    if (cfgGlobal.alertasActivas.RECORDATORIO) {
      const a: NuevaAlerta = {
        clave: `REC:${hoy}`,
        tipo: 'RECORDATORIO',
        trabajador_id: null,
        periodo,
        fecha: hoy,
        titulo: `Sin registro el ${fechaCorta(hoy)}`,
        mensaje: 'Hoy es día laborable y todavía no se han registrado kilos.',
      };
      if (await insertarAlerta(db, a)) nuevas.push(a);
    }
  }
  return nuevas;
}
