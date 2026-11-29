import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { diasEnMes, fechaTexto, hoyTexto, type ClaveConfig, type Config } from '@/domain/calculos';
import {
  agregarAusencia,
  borrarAusencia,
  guardarParametro,
  guardarTrabajador,
  leerParametros,
  listarAlertas,
  mesesConProduccion,
  obtenerTrabajador,
  type Alerta,
  type Trabajador,
} from '@/db/repositorio';
import { cargarPeriodo } from '@/services/periodo';
import { useApp, usePeriodo } from '@/state/app';
import {
  Aviso,
  Barra,
  Boton,
  Campo,
  Etiqueta,
  Fila,
  Pantalla,
  Par,
  Segmento,
  SelectorMes,
  Subtitulo,
  Tarjeta,
  Texto,
  Vacio,
} from '@/ui/componentes';
import { FormularioConfig } from '@/ui/FormularioConfig';
import { C, dias, dinero, fecha, fechaCorta, kg, nombreMes, num, pct } from '@/ui/tema';

type Pestana = 'RESUMEN' | 'AUSENCIAS' | 'VARIABLES' | 'DATOS';
const MOTIVOS = [
  { valor: 'Enfermedad', label: 'Enfermedad' },
  { valor: 'Permiso', label: 'Permiso' },
  { valor: 'Vacaciones', label: 'Vacaciones' },
  { valor: 'Otro', label: 'Otro' },
];

interface FilaHistorial {
  periodo: string;
  anio: number;
  mes: number;
  acumulado: number;
  meta: number;
  dias: number;
  promedio: number;
  pago: number;
  cumplio: boolean;
}

export default function FichaTrabajador() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const esNuevo = id === 'nuevo';
  const db = useSQLiteContext();
  const { anio, mes, irMesAnterior, irMesSiguiente, refrescar, version } = useApp();
  const { datos: d, recargar } = usePeriodo();
  const [t, setT] = useState<Trabajador | null>(null);
  const [pestana, setPestana] = useState<Pestana>(esNuevo ? 'DATOS' : 'RESUMEN');
  const [propios, setPropios] = useState<Partial<Config>>({});
  const [historial, setHistorial] = useState<FilaHistorial[]>([]);
  const [alertas, setAlertas] = useState<Alerta[]>([]);

  useEffect(() => {
    if (esNuevo) return;
    obtenerTrabajador(db, id).then(setT);
    leerParametros(db, 'TRABAJADOR', id).then(setPropios);
    listarAlertas(db, id, 10).then(setAlertas);
    (async () => {
      const meses = (await mesesConProduccion(db, id)).slice(0, 12);
      const filas: FilaHistorial[] = [];
      for (const p of meses) {
        const [a, m] = p.split('-').map(Number);
        const dp = await cargarPeriodo(db, a, m, hoyTexto());
        const x = dp.trabajadores.find((y) => y.t.id === id);
        if (!x) continue;
        filas.push({
          periodo: p,
          anio: a,
          mes: m,
          acumulado: x.r.acumulado,
          meta: x.r.meta,
          dias: x.r.diasHastaMeta,
          promedio: x.r.promedioDiario,
          pago: x.r.pagoNeto,
          cumplio: x.r.estado === 'META_COMPLETA',
        });
      }
      setHistorial(filas);
    })();
  }, [db, id, esNuevo, version]);

  const x = d?.trabajadores.find((y) => y.t.id === id);

  if (esNuevo) {
    return (
      <Pantalla>
        <Stack.Screen options={{ title: 'Nuevo trabajador' }} />
        <Aviso texto="Al registrarlo hereda todas las variables (meta diaria, pago, etc.). Luego puedes personalizarlas en su ficha." />
        <FormDatos
          inicial={null}
          onGuardar={async (datos) => {
            const nuevoId = await guardarTrabajador(db, datos);
            refrescar();
            router.replace(`/trabajadores/${nuevoId}`);
          }}
        />
      </Pantalla>
    );
  }

  if (!t || !d) return <Pantalla>{null}</Pantalla>;

  async function guardarVariables(cambios: Partial<Record<ClaveConfig, unknown>>) {
    await db.withTransactionAsync(async () => {
      for (const [clave, valor] of Object.entries(cambios)) {
        await guardarParametro(db, 'TRABAJADOR', id, clave as ClaveConfig, valor);
      }
    });
    setPropios(await leerParametros(db, 'TRABAJADOR', id));
    await recargar();
    refrescar();
  }

  const r = x?.r;
  const moneda = x?.cfg.moneda ?? d.cfg.moneda;
  const diasConKg = x ? Object.keys(x.kg).sort() : [];

  return (
    <Pantalla>
      <Stack.Screen options={{ title: t.nombre }} />
      <Segmento
        opciones={[
          { valor: 'RESUMEN', label: 'Resumen' },
          { valor: 'AUSENCIAS', label: 'Ausencias' },
          { valor: 'VARIABLES', label: 'Variables' },
          { valor: 'DATOS', label: 'Datos' },
        ]}
        valor={pestana}
        onChange={setPestana}
      />
      {pestana !== 'DATOS' && pestana !== 'VARIABLES' && (
        <SelectorMes anio={anio} mes={mes} onAnterior={irMesAnterior} onSiguiente={irMesSiguiente} />
      )}
      {!t.activo && <Aviso tipo="alerta" texto="Trabajador inactivo: no aparece en el registro diario." />}

      {pestana === 'RESUMEN' && (
        <>
          {!r || !x ? (
            <Vacio texto={`Sin datos en ${nombreMes(anio, mes)}.`} />
          ) : (
            <>
              <Tarjeta style={r.estado === 'META_COMPLETA' ? { backgroundColor: C.verdeClaro, borderColor: C.verde } : undefined}>
                <Fila style={{ justifyContent: 'space-between' }}>
                  <Texto negrita tam={17}>
                    {nombreMes(anio, mes)}
                  </Texto>
                  <Etiqueta estado={r.estado} />
                </Fila>
                <Barra valor={r.avance} />
                <Par
                  label="Meta individual"
                  valor={
                    x.cfg.modoMeta === 'FIJA' && x.cfg.metaFijaMes != null
                      ? `${kg(r.meta)} (meta fija)`
                      : `${kg(r.meta)} (${dias(r.diasLaborables)} × ${kg(x.cfg.metaDiaria)})`
                  }
                />
                {r.ausenciasLaborables > 0 && <Par label="Ausencias en días laborables" valor={`${r.ausenciasLaborables}`} />}
                <Par label="Acumulado" valor={`${kg(r.acumulado)} (${pct(r.avance)})`} />
                <Par label="Faltante" valor={kg(r.faltante)} />
                <Par label="Excedente" valor={kg(r.excedente)} />
                <Par label="Día de cumplimiento" valor={fecha(r.diaCumplimiento)} />
                <Par label="Días trabajados" valor={`${r.diasAsistidos}`} />
                <Par label="Promedio por día" valor={kg(r.promedioDiario)} />
                <Par label={`Descuento almuerzo (${dias(r.diasDescuento)})`} valor={`− ${dinero(r.descuentoAlmuerzo, moneda)}`} />
                {r.pagoExcedente > 0 && <Par label="Pago excedente" valor={`+ ${dinero(r.pagoExcedente, moneda)}`} />}
                <Par label="Pago neto" valor={dinero(r.pagoNeto, moneda)} negrita />
              </Tarjeta>

              <Subtitulo>Producción diaria</Subtitulo>
              <Tarjeta>
                {diasConKg.length === 0 && <Texto tenue>Sin kilos registrados este mes.</Texto>}
                {(() => {
                  let corrido = 0;
                  return diasConKg.map((f) => {
                    corrido += x.kg[f];
                    const marca = f === r.diaCumplimiento;
                    return (
                      <Fila key={f} style={{ justifyContent: 'space-between' }}>
                        <Texto tam={14} color={marca ? C.verde : C.texto} negrita={marca}>
                          {fechaCorta(f)}
                          {marca ? '  ✓ meta' : ''}
                        </Texto>
                        <Texto tam={14} negrita>
                          {kg(x.kg[f])}
                        </Texto>
                        <Texto tam={13} tenue>
                          acum. {num(corrido)}
                        </Texto>
                      </Fila>
                    );
                  });
                })()}
              </Tarjeta>
            </>
          )}

          <Subtitulo>Historial</Subtitulo>
          <Tarjeta>
            {historial.length === 0 && <Texto tenue>Sin meses anteriores.</Texto>}
            {historial.map((h) => (
              <View key={h.periodo} style={{ borderBottomWidth: 1, borderColor: C.linea, paddingVertical: 6 }}>
                <Fila style={{ justifyContent: 'space-between' }}>
                  <Texto negrita tam={14}>
                    {nombreMes(h.anio, h.mes)}
                  </Texto>
                  <Texto negrita tam={14} color={h.cumplio ? C.verde : C.azul}>
                    {h.cumplio ? `Cumplió en ${dias(h.dias)}` : `${pct(h.meta ? h.acumulado / h.meta : 0)}`}
                  </Texto>
                </Fila>
                <Texto tenue tam={13}>
                  {kg(h.acumulado)} · {kg(h.promedio)}/día · pago {dinero(h.pago, moneda)}
                </Texto>
              </View>
            ))}
          </Tarjeta>

          <Subtitulo>Últimas alertas</Subtitulo>
          <Tarjeta>
            {alertas.length === 0 && <Texto tenue>Sin alertas.</Texto>}
            {alertas.map((a) => (
              <View key={a.id} style={{ paddingVertical: 4 }}>
                <Texto negrita tam={14}>
                  {a.titulo}
                </Texto>
                <Texto tenue tam={12}>
                  {fecha(a.fecha)}
                </Texto>
              </View>
            ))}
          </Tarjeta>
        </>
      )}

      {pestana === 'AUSENCIAS' && (
        <Ausencias
          trabajadorId={id}
          anio={anio}
          mes={mes}
          lista={x?.ausencias ?? []}
          cerrado={d.cerrado}
          descuenta={d.cfg.descontarAusencias}
          onCambio={async () => {
            await recargar();
            refrescar();
          }}
        />
      )}

      {pestana === 'VARIABLES' && (
        <>
          <Aviso
            texto={`Variables propias de ${t.nombre}. Lo que no se personalice usa el valor del mes (${nombreMes(anio, mes)}). Una meta fija propia reemplaza a la fórmula.`}
          />
          <FormularioConfig
            ambito="TRABAJADOR"
            heredado={d.cfg}
            propios={propios}
            onGuardar={guardarVariables}
            formulaMeta={
              r ? `Fórmula: ${dias(r.diasLaborables)} × ${kg(x?.cfg.metaDiaria ?? d.cfg.metaDiaria)} = ${kg(r.diasLaborables * (x?.cfg.metaDiaria ?? d.cfg.metaDiaria))}` : undefined
            }
          />
        </>
      )}

      {pestana === 'DATOS' && (
        <FormDatos
          inicial={t}
          onGuardar={async (datos) => {
            await guardarTrabajador(db, { ...datos, id: t.id });
            setT(await obtenerTrabajador(db, t.id));
            refrescar();
            Alert.alert('Guardado', 'Datos del trabajador actualizados.');
          }}
        />
      )}
    </Pantalla>
  );
}

function Ausencias({
  trabajadorId,
  anio,
  mes,
  lista,
  cerrado,
  descuenta,
  onCambio,
}: {
  trabajadorId: string;
  anio: number;
  mes: number;
  lista: { id: string; fecha: string; motivo: string | null }[];
  cerrado: boolean;
  descuenta: boolean;
  onCambio: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const [dia, setDia] = useState('');
  const [motivo, setMotivo] = useState('Permiso');

  async function agregar() {
    const n = Number(dia);
    if (!Number.isInteger(n) || n < 1 || n > diasEnMes(anio, mes)) {
      Alert.alert('Día no válido', `Ingresa un día entre 1 y ${diasEnMes(anio, mes)}.`);
      return;
    }
    await agregarAusencia(db, trabajadorId, fechaTexto(anio, mes, n), motivo);
    setDia('');
    await onCambio();
  }

  return (
    <>
      <Aviso
        texto={
          descuenta
            ? 'Cada ausencia en un día laborable resta un día a la meta individual del trabajador.'
            : 'Las ausencias se registran pero NO restan días a la meta (se cambia en Configuración).'
        }
      />
      {!cerrado && (
        <Tarjeta>
          <Texto negrita>Registrar ausencia</Texto>
          <Campo label={`Día de ${nombreMes(anio, mes)}`} value={dia} onChangeText={setDia} teclado="number-pad" placeholder="Ej. 15" />
          <Segmento opciones={MOTIVOS} valor={motivo} onChange={setMotivo} />
          <Boton titulo="Agregar" icono="add" tipo="azul" onPress={agregar} />
        </Tarjeta>
      )}
      {lista.length === 0 && <Vacio texto="Sin ausencias este mes." />}
      {lista.map((a) => (
        <Tarjeta key={a.id}>
          <Fila style={{ justifyContent: 'space-between' }}>
            <View>
              <Texto negrita>{fecha(a.fecha)}</Texto>
              <Texto tenue tam={13}>
                {a.motivo}
              </Texto>
            </View>
            {!cerrado && (
              <Pressable
                hitSlop={10}
                onPress={async () => {
                  await borrarAusencia(db, a.id);
                  await onCambio();
                }}>
                <Ionicons name="trash-outline" size={22} color={C.rojo} />
              </Pressable>
            )}
          </Fila>
        </Tarjeta>
      ))}
    </>
  );
}

function FormDatos({
  inicial,
  onGuardar,
}: {
  inicial: Trabajador | null;
  onGuardar: (t: Omit<Trabajador, 'id'>) => Promise<void>;
}) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [cedula, setCedula] = useState(inicial?.cedula ?? '');
  const [telefono, setTelefono] = useState(inicial?.telefono ?? '');
  const [ingreso, setIngreso] = useState(inicial?.fecha_ingreso ?? hoyTexto());
  const [obs, setObs] = useState(inicial?.observaciones ?? '');
  const [activo, setActivo] = useState(inicial ? inicial.activo === 1 : true);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    if (!nombre.trim()) {
      Alert.alert('Falta el nombre', 'Ingresa el nombre del trabajador.');
      return;
    }
    if (ingreso && !/^\d{4}-\d{2}-\d{2}$/.test(ingreso)) {
      Alert.alert('Fecha no válida', 'Usa el formato AAAA-MM-DD, por ejemplo 2026-11-03.');
      return;
    }
    setGuardando(true);
    try {
      await onGuardar({
        nombre: nombre.trim(),
        cedula: cedula.trim() || null,
        telefono: telefono.trim() || null,
        fecha_ingreso: ingreso || null,
        observaciones: obs.trim() || null,
        activo: activo ? 1 : 0,
      });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Tarjeta>
      <Campo label="Nombre *" value={nombre} onChangeText={setNombre} placeholder="Nombre y apellido" />
      <Campo label="Cédula" value={cedula} onChangeText={setCedula} teclado="number-pad" />
      <Campo label="Teléfono" value={telefono} onChangeText={setTelefono} teclado="phone-pad" />
      <Campo label="Fecha de ingreso" value={ingreso} onChangeText={setIngreso} placeholder="AAAA-MM-DD" />
      <Campo label="Observaciones" value={obs} onChangeText={setObs} multilinea />
      <Texto tenue tam={13}>
        Estado
      </Texto>
      <Segmento
        opciones={[
          { valor: 'si', label: 'Activo' },
          { valor: 'no', label: 'Inactivo' },
        ]}
        valor={activo ? 'si' : 'no'}
        onChange={(v) => setActivo(v === 'si')}
      />
      <Boton titulo={guardando ? 'Guardando…' : 'Guardar'} icono="save" onPress={guardar} disabled={guardando} />
    </Tarjeta>
  );
}
