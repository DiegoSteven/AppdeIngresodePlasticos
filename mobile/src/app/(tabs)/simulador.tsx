import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { simular } from '@/domain/calculos';
import type { DatosPeriodo } from '@/services/periodo';
import { useApp, usePeriodo } from '@/state/app';
import { Aviso, Boton, Campo, Fila, Pantalla, SelectorMes, Subtitulo, Tarjeta, Texto } from '@/ui/componentes';
import { C, dinero, kg, leerNumero, num } from '@/ui/tema';

export default function Simulador() {
  const { anio, mes, irMesAnterior, irMesSiguiente } = useApp();
  const { datos: d } = usePeriodo();
  return (
    <Pantalla>
      <SelectorMes anio={anio} mes={mes} onAnterior={irMesAnterior} onSiguiente={irMesSiguiente} />
      {d && <Contenido key={JSON.stringify([d.periodo, d.meta, d.diasLaborables, d.cfg])} d={d} />}
    </Pantalla>
  );
}

function Contenido({ d }: { d: DatosPeriodo }) {
  const [meta, setMeta] = useState(String(d.meta));
  const [dias, setDias] = useState(String(d.diasLaborables));
  const [pago, setPago] = useState(String(d.cfg.pagoMensual));
  const [almuerzo, setAlmuerzo] = useState(String(d.cfg.costoAlmuerzo));
  const [extra, setExtra] = useState<number[]>([]);
  const [nuevoN, setNuevoN] = useState('');

  const filas = useMemo(() => {
    const m = leerNumero(meta) ?? d.meta;
    const dl = Math.round(leerNumero(dias) ?? d.diasLaborables);
    return simular(
      m,
      dl,
      { pagoMensual: leerNumero(pago) ?? d.cfg.pagoMensual, costoAlmuerzo: leerNumero(almuerzo) ?? d.cfg.costoAlmuerzo },
      [...d.cfgGlobal.escenariosDias, ...extra],
    );
  }, [d, meta, dias, pago, almuerzo, extra]);

  const moneda = d.cfg.moneda;
  const maxKg = Math.max(...filas.map((f) => f.kgDia), 1);
  const diasLab = Math.round(leerNumero(dias) ?? d.diasLaborables);

  return (
    <>
      <Tarjeta>
        <Texto negrita>Datos del mes</Texto>
        <Fila style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Campo label="Meta mensual (kg)" value={meta} onChangeText={setMeta} teclado="decimal-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Campo label="Días laborables" value={dias} onChangeText={setDias} teclado="number-pad" />
          </View>
        </Fila>
        <Fila style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Campo label={`Pago mensual (${moneda})`} value={pago} onChangeText={setPago} teclado="decimal-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Campo label={`Almuerzo/día (${moneda})`} value={almuerzo} onChangeText={setAlmuerzo} teclado="decimal-pad" />
          </View>
        </Fila>
        <Fila style={{ alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Campo label="Agregar escenario (N días)" value={nuevoN} onChangeText={setNuevoN} teclado="number-pad" />
          </View>
          <View style={{ marginBottom: 12 }}>
            <Boton
              compacto
              tipo="azul"
              titulo="Agregar"
              icono="add"
              onPress={() => {
                const n = Math.round(leerNumero(nuevoN) ?? 0);
                if (n > 0) setExtra((e) => [...e, n]);
                setNuevoN('');
              }}
            />
          </View>
        </Fila>
        <Texto tenue tam={12}>
          Los escenarios fijos ({d.cfgGlobal.escenariosDias.join(', ')} días) se cambian en Configuración.
        </Texto>
      </Tarjeta>

      <Subtitulo>Escenarios</Subtitulo>
      {filas.map((f) => {
        const todos = f.n === diasLab;
        return (
          <Tarjeta key={f.n} style={todos ? { borderColor: C.azul } : { borderColor: C.verde }}>
            <Fila style={{ justifyContent: 'space-between' }}>
              <Texto negrita tam={17} color={todos ? C.azul : C.verde}>
                {f.n} días{todos ? ' (todo el mes)' : ''}
              </Texto>
              <Texto negrita tam={17}>
                {dinero(f.pagoNeto, moneda)}
              </Texto>
            </Fila>
            <View style={{ height: 14, backgroundColor: C.grisClaro, borderRadius: 7, overflow: 'hidden' }}>
              <View
                style={{
                  width: `${(f.kgDia / maxKg) * 100}%`,
                  height: '100%',
                  backgroundColor: todos ? C.azul : C.verde,
                }}
              />
            </View>
            <Fila style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <Mini label="kg/día requeridos" valor={kg(f.kgDia)} />
              <Mini label="Descuento" valor={dinero(f.descuento, moneda)} />
              <Mini label="Días liberados" valor={`${f.diasLiberados}`} />
            </Fila>
            <Fila style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <Mini label="Capacidad del mes" valor={kg(f.capacidadMes)} />
              <Mini label="Costo por kg" valor={`${moneda} ${num(f.costoPorKg, 4)}`} />
              <View style={{ flex: 1 }} />
            </Fila>
          </Tarjeta>
        );
      })}
      {extra.length > 0 && <Boton tipo="texto" titulo="Quitar escenarios agregados" onPress={() => setExtra([])} />}

      <Aviso
        texto={
          'Con mayor rendimiento el trabajador gana más (menos almuerzos descontados) y se liberan días para producción ' +
          'adicional: el costo por kg baja si esos días se aprovechan. Si el trabajador deja de trabajar al cumplir, ' +
          `la meta cuesta lo mismo (${dinero(leerNumero(pago) ?? d.cfg.pagoMensual, moneda)}).`
        }
      />
    </>
  );
}

function Mini({ label, valor }: { label: string; valor: string }) {
  return (
    <View style={{ flex: 1, minWidth: 90 }}>
      <Text style={{ fontSize: 11, color: C.gris }}>{label}</Text>
      <Text style={{ fontSize: 14, fontWeight: '700', color: C.texto }}>{valor}</Text>
    </View>
  );
}
