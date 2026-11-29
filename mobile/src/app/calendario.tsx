import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Pressable, Text, View } from 'react-native';

import { diaSemana, diasDelMes, type TipoExcepcion } from '@/domain/calculos';
import { guardarExcepcion } from '@/db/repositorio';
import { useApp, usePeriodo } from '@/state/app';
import { Aviso, Dato, Datos, Fila, Pantalla, SelectorMes, Tarjeta, Texto } from '@/ui/componentes';
import { C, DIAS_CORTOS, DIAS_NOMBRE, kg } from '@/ui/tema';

const SIGUIENTE: Record<string, TipoExcepcion | null> = { NORMAL: 'NO', NO: 'SI', SI: null };

export default function Calendario() {
  const db = useSQLiteContext();
  const { anio, mes, irMesAnterior, irMesSiguiente, refrescar } = useApp();
  const { datos: d } = usePeriodo();
  if (!d) return <Pantalla>{null}</Pantalla>;

  const dias = diasDelMes(anio, mes);
  const huecos = diaSemana(dias[0]) - 1;
  const celdas: (string | null)[] = [...Array(huecos).fill(null), ...dias];
  while (celdas.length % 7) celdas.push(null);

  async function cambiar(f: string) {
    if (!d || d.cerrado) {
      Alert.alert('Mes cerrado', 'Reabre el mes en Pagos y cierre para modificar el calendario.');
      return;
    }
    const actual = d.excepciones[f] ?? 'NORMAL';
    await guardarExcepcion(db, f, SIGUIENTE[actual]);
    refrescar();
  }

  return (
    <Pantalla>
      <SelectorMes anio={anio} mes={mes} onAnterior={irMesAnterior} onSiguiente={irMesSiguiente} />
      <Datos>
        <Dato label="Días laborables" valor={`${d.diasLaborables}`} />
        <Dato label="Meta mensual" valor={kg(d.meta)} color={C.azul} />
      </Datos>
      <Aviso
        texto={`Toca un día para cambiarlo: normal → feriado ("No") → día adicional ("Sí") → normal. Días laborables de la semana: ${d.cfg.diasSemanaLaborables
          .map((n) => DIAS_NOMBRE[n - 1])
          .join(', ')} (se cambia en Configuración).`}
      />
      <Tarjeta>
        <View style={{ flexDirection: 'row' }}>
          {DIAS_CORTOS.map((l) => (
            <Text key={l} style={{ flex: 1, textAlign: 'center', color: C.gris, fontWeight: '700' }}>
              {l}
            </Text>
          ))}
        </View>
        {Array.from({ length: celdas.length / 7 }, (_, fila) => (
          <View key={fila} style={{ flexDirection: 'row', gap: 4 }}>
            {celdas.slice(fila * 7, fila * 7 + 7).map((f, i) => {
              if (!f) return <View key={i} style={{ flex: 1 }} />;
              const exc = d.excepciones[f];
              const lab = d.laborables.includes(f);
              const fondo = exc === 'NO' ? C.azulClaro : exc === 'SI' ? C.verde : lab ? C.verdeClaro : C.grisClaro;
              const borde = exc === 'NO' ? C.azul : exc === 'SI' ? C.verde : 'transparent';
              return (
                <Pressable
                  key={f}
                  onPress={() => cambiar(f)}
                  style={{
                    flex: 1,
                    aspectRatio: 1,
                    marginVertical: 2,
                    borderRadius: 8,
                    backgroundColor: fondo,
                    borderWidth: 2,
                    borderColor: borde,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ fontWeight: '700', color: exc === 'SI' ? C.blanco : lab ? C.texto : C.gris }}>
                    {Number(f.slice(8))}
                  </Text>
                  {exc && (
                    <Text style={{ fontSize: 9, color: exc === 'SI' ? C.blanco : C.azul }}>
                      {exc === 'NO' ? 'feriado' : 'extra'}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </Tarjeta>
      <Fila style={{ flexWrap: 'wrap', gap: 12 }}>
        <Leyenda color={C.verdeClaro} texto="Laborable" />
        <Leyenda color={C.grisClaro} texto="No laborable" />
        <Leyenda color={C.azulClaro} borde={C.azul} texto="Feriado (No)" />
        <Leyenda color={C.verde} texto="Día adicional (Sí)" />
      </Fila>
      <Texto tenue tam={12}>
        Cada día marcado cambia la meta en {kg(d.cfg.metaDiaria)} (modo días × meta diaria).
      </Texto>
    </Pantalla>
  );
}

function Leyenda({ color, texto, borde }: { color: string; texto: string; borde?: string }) {
  return (
    <Fila>
      <View style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: color, borderWidth: borde ? 2 : 0, borderColor: borde }} />
      <Text style={{ fontSize: 13, color: C.texto }}>{texto}</Text>
    </Fila>
  );
}
