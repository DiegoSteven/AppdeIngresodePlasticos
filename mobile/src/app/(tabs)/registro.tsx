import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';

import { diaSemana, diasDelMes, hoyTexto } from '@/domain/calculos';
import { guardarProduccionDia } from '@/db/repositorio';
import { evaluarTrasRegistro } from '@/services/alertas';
import type { DatosPeriodo } from '@/services/periodo';
import { useApp, usePeriodo } from '@/state/app';
import { Aviso, Boton, Chip, Fila, Pantalla, SelectorMes, Tarjeta, Texto, Vacio, s } from '@/ui/componentes';
import { C, DIAS_NOMBRE, fecha, kg, leerNumero, num } from '@/ui/tema';

/** Día por defecto: hoy si está en el mes, si no el primer día laborable. */
function diaPorDefecto(d: DatosPeriodo): string {
  const hoy = hoyTexto();
  if (hoy.startsWith(d.periodo)) return hoy;
  return d.laborables[0] ?? diasDelMes(d.anio, d.mes)[0];
}

export default function Registro() {
  const { anio, mes, irMesAnterior, irMesSiguiente } = useApp();
  const { datos: d, recargar } = usePeriodo();
  const [elegido, setElegido] = useState<string | null>(null);

  if (!d) return <Pantalla>{null}</Pantalla>;

  const dias = diasDelMes(anio, mes);
  const dia = elegido && elegido.startsWith(d.periodo) ? elegido : diaPorDefecto(d);
  const idx = dias.indexOf(dia);
  const excepcion = d.excepciones[dia];
  const laborable = d.laborables.includes(dia);
  const estadoDia =
    excepcion === 'NO' ? 'Feriado' : excepcion === 'SI' ? 'Día adicional' : laborable ? 'Laborable' : 'No laborable';
  const activos = d.trabajadores.filter((x) => x.t.activo === 1 || x.kg[dia] != null);
  // El formulario se reinicia cuando cambia el día o los kg guardados de ese día.
  const claveForm = `${dia}|${activos.map((x) => `${x.t.id}:${x.kg[dia] ?? ''}`).join(',')}`;

  return (
    <Pantalla>
      <SelectorMes anio={anio} mes={mes} onAnterior={irMesAnterior} onSiguiente={irMesSiguiente} />
      <Tarjeta>
        <Fila style={{ justifyContent: 'space-between' }}>
          <Pressable disabled={idx <= 0} onPress={() => setElegido(dias[idx - 1])} hitSlop={12} accessibilityRole="button" accessibilityLabel="Día anterior">
            <Ionicons name="chevron-back-circle" size={36} color={idx <= 0 ? C.linea : C.azul} />
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Texto tenue tam={13}>
              {DIAS_NOMBRE[diaSemana(dia) - 1]}
            </Texto>
            <Texto negrita tam={22}>
              {fecha(dia)}
            </Texto>
            <Chip texto={estadoDia} color={laborable ? C.verde : C.gris} fondo={laborable ? C.verdeClaro : C.grisClaro} />
          </View>
          <Pressable disabled={idx >= dias.length - 1} onPress={() => setElegido(dias[idx + 1])} hitSlop={12} accessibilityRole="button" accessibilityLabel="Día siguiente">
            <Ionicons name="chevron-forward-circle" size={36} color={idx >= dias.length - 1 ? C.linea : C.azul} />
          </Pressable>
        </Fila>
      </Tarjeta>

      {d.cerrado && <Aviso tipo="ok" texto="Este mes está cerrado. Reábrelo en Pagos y cierre para editar." />}
      {activos.length === 0 ? (
        <Vacio texto="Registra trabajadores para empezar a anotar kilos.">
          <Boton titulo="Registrar trabajador" icono="person-add" onPress={() => router.push('/trabajadores/nuevo')} />
        </Vacio>
      ) : (
        <FormDia key={claveForm} d={d} dia={dia} activos={activos} recargar={recargar} />
      )}
    </Pantalla>
  );
}

function FormDia({
  d,
  dia,
  activos,
  recargar,
}: {
  d: DatosPeriodo;
  dia: string;
  activos: DatosPeriodo['trabajadores'];
  recargar: () => Promise<DatosPeriodo>;
}) {
  const db = useSQLiteContext();
  const { refrescar } = useApp();
  const [valores, setValores] = useState<Record<string, string>>(() =>
    Object.fromEntries(activos.map((x) => [x.t.id, x.kg[dia] != null ? String(x.kg[dia]) : ''])),
  );
  const [guardando, setGuardando] = useState(false);
  const total = activos.reduce((acc, x) => acc + (leerNumero(valores[x.t.id] ?? '') ?? 0), 0);

  async function guardar() {
    const cambios: Record<string, number | null> = {};
    for (const x of activos) {
      const texto = valores[x.t.id] ?? '';
      const n = leerNumero(texto);
      if (texto.trim() !== '' && (n === null || n < 0)) {
        Alert.alert('Valor no válido', `Revisa los kg de ${x.t.nombre}.`);
        return;
      }
      cambios[x.t.id] = n;
    }
    setGuardando(true);
    try {
      await guardarProduccionDia(db, dia, cambios);
      const nuevo = await recargar();
      const alertas = await evaluarTrasRegistro(db, nuevo, dia);
      refrescar();
      const metas = alertas.filter((a) => a.tipo === 'META_CUMPLIDA' || a.tipo === 'EQUIPO_COMPLETO');
      if (metas.length > 0) {
        Alert.alert(metas[0].titulo, metas.map((a) => a.mensaje).join('\n\n'), [
          { text: 'Ver pagos', onPress: () => router.push('/pagos') },
          { text: 'OK' },
        ]);
      } else {
        const otras = alertas.length ? `\n\n${alertas.map((a) => `• ${a.titulo}`).join('\n')}` : '';
        Alert.alert('Guardado', `Kilos del ${fecha(dia)} guardados.${otras}`);
      }
    } catch (e) {
      Alert.alert('Error', String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      {activos.map((x) => {
        const ausente = x.ausencias.find((a) => a.fecha === dia);
        return (
          <Tarjeta key={x.t.id}>
            <Fila style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Texto negrita tam={16}>
                  {x.t.nombre}
                </Texto>
                <Texto tenue tam={13}>
                  Acumulado {kg(x.r.acumulado)} de {kg(x.r.meta)}
                </Texto>
                {ausente && <Chip texto={`Ausente: ${ausente.motivo ?? ''}`} color={C.ambar} fondo={C.ambarClaro} />}
              </View>
              <View style={{ width: 130, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <TextInput
                  editable={!d.cerrado}
                  value={valores[x.t.id] ?? ''}
                  onChangeText={(t) => setValores((v) => ({ ...v, [x.t.id]: t }))}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor="#9AA5AB"
                  style={[s.input, { flex: 1, minWidth: 0, width: '100%', textAlign: 'right', fontSize: 20, fontWeight: '700' }]}
                />
                <Text style={{ color: C.gris }}>kg</Text>
              </View>
            </Fila>
          </Tarjeta>
        );
      })}
      <Tarjeta style={{ backgroundColor: C.azulClaro, borderColor: C.azul }}>
        <Fila style={{ justifyContent: 'space-between' }}>
          <Texto negrita>Total del día</Texto>
          <Texto negrita tam={20} color={C.azul}>
            {num(total, total % 1 ? 1 : 0)} kg
          </Texto>
        </Fila>
      </Tarjeta>
      <Boton titulo={guardando ? 'Guardando…' : 'Guardar'} icono="save" onPress={guardar} disabled={guardando || d.cerrado} />
    </>
  );
}
