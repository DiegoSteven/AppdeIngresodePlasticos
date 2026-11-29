import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { diasDelMes, mesAnterior } from '@/domain/calculos';
import { leerProduccion } from '@/db/repositorio';
import { useApp, usePeriodo } from '@/state/app';
import {
  Dato,
  Datos,
  Etiqueta,
  Fila,
  Pantalla,
  Par,
  SelectorMes,
  Subtitulo,
  Tarjeta,
  Texto,
  Vacio,
} from '@/ui/componentes';
import { C, dinero, fechaCorta, kg, num, pct } from '@/ui/tema';

function GraficoDias({
  dias,
  totales,
  laborables,
  referencia,
}: {
  dias: string[];
  totales: Record<string, number>;
  laborables: string[];
  referencia: number;
}) {
  const max = Math.max(referencia, ...dias.map((f) => totales[f] ?? 0), 1);
  const alto = 140;
  return (
    <View>
      <View style={{ height: alto, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
        {referencia > 0 && (
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: (referencia / max) * alto,
              borderTopWidth: 1,
              borderStyle: 'dashed',
              borderColor: C.azul,
            }}
          />
        )}
        {dias.map((f) => {
          const v = totales[f] ?? 0;
          const lab = laborables.includes(f);
          return (
            <View
              key={f}
              style={{
                flex: 1,
                height: Math.max(v > 0 ? 3 : 1, (v / max) * alto),
                backgroundColor: v > 0 ? (v >= referencia ? C.verde : C.azul) : lab ? C.linea : 'transparent',
                borderTopLeftRadius: 2,
                borderTopRightRadius: 2,
              }}
            />
          );
        })}
      </View>
      <Fila style={{ justifyContent: 'space-between', marginTop: 4 }}>
        <Text style={{ fontSize: 11, color: C.gris }}>{fechaCorta(dias[0])}</Text>
        <Text style={{ fontSize: 11, color: C.azul }}>- - meta diaria del equipo {kg(referencia)}</Text>
        <Text style={{ fontSize: 11, color: C.gris }}>{fechaCorta(dias[dias.length - 1])}</Text>
      </Fila>
    </View>
  );
}

export default function Metricas() {
  const db = useSQLiteContext();
  const { anio, mes, irMesAnterior, irMesSiguiente } = useApp();
  const { datos: d } = usePeriodo();
  const [totalAnterior, setTotalAnterior] = useState<number | null>(null);

  useEffect(() => {
    const p = mesAnterior(anio, mes);
    leerProduccion(db, p.anio, p.mes).then((rows) => setTotalAnterior(rows.reduce((a, r) => a + r.kg, 0)));
  }, [db, anio, mes, d]);

  if (!d) return <Pantalla>{null}</Pantalla>;
  const moneda = d.cfg.moneda;
  const activos = d.trabajadores.filter((x) => x.t.activo === 1 || x.r.acumulado > 0);
  const cumplieron = activos.filter((x) => x.r.estado === 'META_COMPLETA').length;
  const transcurridos = d.laborables.filter((f) => f <= d.hoy).length;
  const restantes = d.diasLaborables - transcurridos;
  const nomina = activos.reduce((a, x) => a + (x.r.estado === 'META_COMPLETA' ? x.r.pagoNeto : x.r.pagoProyectado ?? x.r.pagoNeto), 0);
  const descuentos = activos.reduce((a, x) => a + x.r.descuentoAlmuerzo, 0);
  const variacion = totalAnterior && totalAnterior > 0 ? (d.totalMes - totalAnterior) / totalAnterior : null;
  const ranking = [...activos].filter((x) => x.r.diasAsistidos > 0).sort((a, b) => b.r.promedioDiario - a.r.promedioDiario);
  const metaDiariaEquipo = activos.reduce((a, x) => a + x.cfg.metaDiaria, 0);

  return (
    <Pantalla>
      <SelectorMes anio={anio} mes={mes} onAnterior={irMesAnterior} onSiguiente={irMesSiguiente} />

      <Subtitulo>Equipo</Subtitulo>
      <Datos>
        <Dato label="Total del mes" valor={kg(d.totalMes)} color={C.verde} />
        <Dato label="Cumplimiento del equipo" valor={activos.length ? pct(cumplieron / activos.length) : '—'} color={C.azul} />
        <Dato label="Días laborables transcurridos" valor={`${transcurridos} de ${d.diasLaborables}`} />
        <Dato label="Días restantes" valor={`${Math.max(0, restantes)}`} />
        <Dato label="Nómina proyectada" valor={dinero(nomina, moneda)} />
        <Dato label="Descuento almuerzos" valor={dinero(descuentos, moneda)} />
        <Dato
          label="vs. mes anterior"
          valor={variacion === null ? '—' : `${variacion >= 0 ? '+' : ''}${pct(variacion)}`}
          color={variacion === null ? C.texto : variacion >= 0 ? C.verde : C.ambar}
        />
        <Dato label="Promedio diario equipo" valor={transcurridos ? kg(d.totalMes / transcurridos) : '—'} />
      </Datos>

      <Tarjeta>
        <Texto negrita>Kg por día</Texto>
        <GraficoDias
          dias={diasDelMes(anio, mes)}
          totales={d.totalesDia}
          laborables={d.laborables}
          referencia={metaDiariaEquipo}
        />
      </Tarjeta>

      {ranking.length > 0 && (
        <Tarjeta>
          <Texto negrita>Ranking de rendimiento (kg/día)</Texto>
          {ranking.map((x, i) => (
            <Fila key={x.t.id} style={{ justifyContent: 'space-between' }}>
              <Texto>
                {i + 1}. {x.t.nombre}
              </Texto>
              <Texto negrita color={x.r.promedioDiario >= x.cfg.metaDiaria ? C.verde : C.azul}>
                {kg(x.r.promedioDiario)}
              </Texto>
            </Fila>
          ))}
        </Tarjeta>
      )}

      <Subtitulo>Por trabajador</Subtitulo>
      {activos.length === 0 && <Vacio texto="Sin trabajadores en este mes." />}
      {activos.map(({ t, r, cfg }) => (
        <Tarjeta key={t.id} onPress={() => router.push(`/trabajadores/${t.id}`)}>
          <Fila style={{ justifyContent: 'space-between' }}>
            <Texto negrita tam={16}>
              {t.nombre}
            </Texto>
            <Etiqueta estado={r.semaforo} />
          </Fila>
          <Par label="Avance" valor={`${pct(r.avance)} · ${num(r.acumulado)} / ${kg(r.meta)}`} />
          <Par label="Promedio por día trabajado" valor={kg(r.promedioDiario)} />
          <Par
            label="Ritmo necesario"
            valor={r.estado === 'META_COMPLETA' ? 'Meta cumplida' : r.ritmoNecesario == null ? 'Sin días restantes' : `${kg(r.ritmoNecesario)}/día`}
          />
          <Par
            label={r.estado === 'META_COMPLETA' ? 'Cumplió el' : 'Fecha proyectada'}
            valor={r.fechaProyectada ? fechaCorta(r.fechaProyectada) : r.diasParaCumplir == null ? '—' : 'No alcanza este mes'}
          />
          <Par label="Días trabajados" valor={`${r.diasAsistidos}`} />
          <Par
            label={r.estado === 'META_COMPLETA' ? 'Pago neto' : 'Pago proyectado'}
            valor={r.pagoProyectado == null ? '—' : dinero(r.pagoProyectado, cfg.moneda)}
            negrita
          />
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
