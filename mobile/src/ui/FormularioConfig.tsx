import { useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';

import {
  AMBITOS_POR_CLAVE,
  TIPOS_ALERTA,
  type Ambito,
  type ClaveConfig,
  type Config,
  type TipoAlerta,
} from '@/domain/calculos';
import { NOMBRE_ALERTA } from '@/services/alertas';
import { Boton, Segmento, Subtitulo, Tarjeta, s } from './componentes';
import { C, DIAS_CORTOS, DIAS_NOMBRE, num } from './tema';

type Tipo = 'numero' | 'numeroNulo' | 'dias' | 'opcion' | 'listaNumeros' | 'bool' | 'hora' | 'texto' | 'alertas';

interface Descriptor {
  clave: ClaveConfig;
  label: string;
  tipo: Tipo;
  grupo: 'Producción y meta' | 'Pago' | 'Simulador' | 'Alertas';
  unidad?: string;
  ayuda?: string;
  opciones?: { valor: string; label: string }[];
}

export const DESCRIPTORES: Descriptor[] = [
  { clave: 'metaDiaria', label: 'Meta diaria', tipo: 'numero', grupo: 'Producción y meta', unidad: 'kg', ayuda: 'Rendimiento esperado por día laborable' },
  {
    clave: 'modoMeta',
    label: 'Cómo se calcula la meta',
    tipo: 'opcion',
    grupo: 'Producción y meta',
    opciones: [
      { valor: 'DIAS', label: 'Días × meta diaria' },
      { valor: 'FIJA', label: 'Meta fija' },
    ],
  },
  {
    clave: 'metaFijaMes',
    label: 'Meta fija del mes',
    tipo: 'numeroNulo',
    grupo: 'Producción y meta',
    unidad: 'kg',
    ayuda: 'Si se deja vacía se usa la fórmula: días laborables × meta diaria',
  },
  { clave: 'diasSemanaLaborables', label: 'Días de la semana laborables', tipo: 'dias', grupo: 'Producción y meta' },
  {
    clave: 'descontarAusencias',
    label: 'Las ausencias restan días a la meta',
    tipo: 'bool',
    grupo: 'Producción y meta',
  },
  { clave: 'pagoMensual', label: 'Pago mensual al cumplir', tipo: 'numero', grupo: 'Pago', unidad: '$' },
  { clave: 'costoAlmuerzo', label: 'Costo del almuerzo por día', tipo: 'numero', grupo: 'Pago', unidad: '$' },
  {
    clave: 'modoDescuentoAlmuerzo',
    label: 'Días que se descuentan de almuerzo',
    tipo: 'opcion',
    grupo: 'Pago',
    opciones: [
      { valor: 'HASTA_META', label: 'Hasta la meta' },
      { valor: 'TODOS', label: 'Todos' },
      { valor: 'NINGUNO', label: 'Ninguno' },
    ],
  },
  {
    clave: 'modoPagoIncumplido',
    label: 'Si no cumple la meta',
    tipo: 'opcion',
    grupo: 'Pago',
    opciones: [
      { valor: 'PROPORCIONAL', label: 'Pago proporcional' },
      { valor: 'NADA', label: 'No se paga' },
    ],
  },
  { clave: 'valorKgExcedente', label: 'Pago por kg excedente', tipo: 'numero', grupo: 'Pago', unidad: '$/kg' },
  { clave: 'moneda', label: 'Moneda', tipo: 'texto', grupo: 'Pago' },
  {
    clave: 'escenariosDias',
    label: 'Escenarios del simulador (días)',
    tipo: 'listaNumeros',
    grupo: 'Simulador',
    ayuda: 'Separados por coma. Siempre se agrega "todo el mes".',
  },
  { clave: 'hitosAvance', label: 'Hitos de avance que avisan', tipo: 'listaNumeros', grupo: 'Alertas', unidad: '%' },
  {
    clave: 'umbralKgBajo',
    label: 'Avisar si un día produce menos de',
    tipo: 'numeroNulo',
    grupo: 'Alertas',
    unidad: 'kg',
    ayuda: 'Vacío = igual a la meta diaria',
  },
  { clave: 'horaRecordatorio', label: 'Hora del recordatorio de registro', tipo: 'hora', grupo: 'Alertas' },
  { clave: 'horaRiesgo', label: 'Hora de revisión de riesgo', tipo: 'hora', grupo: 'Alertas' },
  { clave: 'diasAvisoFinMes', label: 'Avisar fin de mes con', tipo: 'numero', grupo: 'Alertas', unidad: 'días laborables' },
  { clave: 'alertasActivas', label: 'Alertas activas', tipo: 'alertas', grupo: 'Alertas' },
];

function mostrar(d: Descriptor, v: unknown, moneda: string, formulaMeta?: string): string {
  if (v === null || v === undefined) {
    if (d.clave === 'metaFijaMes') return formulaMeta ?? 'Fórmula: días laborables × meta diaria';
    if (d.clave === 'umbralKgBajo') return 'Igual a la meta diaria';
    return '—';
  }
  switch (d.tipo) {
    case 'numero':
    case 'numeroNulo':
      if (d.unidad === '$') return `${moneda} ${num(v as number, 2)}`;
      if (d.unidad === '$/kg') return `${moneda} ${num(v as number, 4)} por kg`;
      return `${num(v as number, (v as number) % 1 ? 2 : 0)}${d.unidad ? ` ${d.unidad}` : ''}`;
    case 'dias':
      return (v as number[]).length === 0
        ? 'Ninguno'
        : (v as number[]).map((x) => DIAS_NOMBRE[x - 1].slice(0, 3)).join(', ');
    case 'opcion':
      return d.opciones?.find((o) => o.valor === v)?.label ?? String(v);
    case 'listaNumeros':
      return (v as number[]).join(', ') + (d.unidad ? ` ${d.unidad}` : '');
    case 'bool':
      return v ? 'Sí' : 'No';
    case 'alertas': {
      const act = TIPOS_ALERTA.filter((t) => (v as Record<TipoAlerta, boolean>)[t]);
      return `${act.length} de ${TIPOS_ALERTA.length} activas`;
    }
    default:
      return String(v);
  }
}

/** Convierte el borrador del editor al valor a guardar; lanza Error si no es válido. */
function convertir(d: Descriptor, v: unknown): unknown {
  switch (d.tipo) {
    case 'numero':
    case 'numeroNulo': {
      const t = String(v ?? '').trim().replace(',', '.');
      if (t === '') {
        if (d.tipo === 'numeroNulo') return null;
        throw new Error(`${d.label}: ingresa un número.`);
      }
      const n = Number(t);
      if (!isFinite(n) || n < 0) throw new Error(`${d.label}: número no válido.`);
      return n;
    }
    case 'listaNumeros': {
      const lista = String(v ?? '')
        .split(/[,;\s]+/)
        .filter(Boolean)
        .map(Number);
      if (lista.some((n) => !isFinite(n) || n <= 0)) throw new Error(`${d.label}: usa números separados por coma.`);
      return Array.from(new Set(lista)).sort((a, b) => a - b);
    }
    case 'hora': {
      const t = String(v ?? '').trim();
      if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(t)) throw new Error(`${d.label}: usa el formato HH:MM (ej. 18:00).`);
      return t.padStart(5, '0');
    }
    case 'texto': {
      const t = String(v ?? '').trim();
      if (!t) throw new Error(`${d.label}: no puede estar vacío.`);
      return t;
    }
    default:
      return v;
  }
}

function aBorrador(d: Descriptor, v: unknown): unknown {
  if (d.tipo === 'numero' || d.tipo === 'numeroNulo') return v == null ? '' : String(v);
  if (d.tipo === 'listaNumeros') return (v as number[]).join(', ');
  return v;
}

interface Props {
  ambito: Ambito;
  /** Valores del nivel superior (lo que se usa si no se personaliza) */
  heredado: Config;
  /** Valores personalizados en este nivel */
  propios: Partial<Config>;
  onGuardar: (cambios: Partial<Record<ClaveConfig, unknown>>) => Promise<void>;
  /** Texto que explica la meta por fórmula, ej. "22 días × 600 kg = 13 200 kg" */
  formulaMeta?: string;
  soloLectura?: boolean;
}

const NOMBRE_HEREDADO: Record<Ambito, string> = {
  GLOBAL: 'Valor por defecto',
  MES: 'Valor general',
  TRABAJADOR: 'Valor del mes',
};

/** Se reinicia (key) cada vez que cambian los valores guardados. */
export function FormularioConfig(props: Props) {
  const k = JSON.stringify([props.ambito, props.heredado, props.propios, props.soloLectura]);
  return <FormularioInterno key={k} {...props} />;
}

function FormularioInterno({ ambito, heredado, propios, onGuardar, formulaMeta, soloLectura }: Props) {
  const descs = DESCRIPTORES.filter((d) => AMBITOS_POR_CLAVE[d.clave].includes(ambito));
  const [activo, setActivo] = useState<Partial<Record<ClaveConfig, boolean>>>(() =>
    Object.fromEntries(descs.map((d) => [d.clave, propios[d.clave] !== undefined])),
  );
  const [borrador, setBorrador] = useState<Partial<Record<ClaveConfig, unknown>>>(() =>
    Object.fromEntries(
      descs.map((d) => [d.clave, aBorrador(d, propios[d.clave] !== undefined ? propios[d.clave] : heredado[d.clave])]),
    ),
  );
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const cambios: Partial<Record<ClaveConfig, unknown>> = {};
    try {
      for (const d of descs) {
        cambios[d.clave] = activo[d.clave] ? convertir(d, borrador[d.clave]) : null;
      }
    } catch (e) {
      Alert.alert('Revisa los datos', e instanceof Error ? e.message : String(e));
      return;
    }
    setGuardando(true);
    try {
      await onGuardar(cambios);
      Alert.alert('Guardado', 'La configuración se actualizó y los cálculos se recalcularon.');
    } finally {
      setGuardando(false);
    }
  }

  const grupos = Array.from(new Set(descs.map((d) => d.grupo)));
  return (
    <View style={{ gap: 12 }}>
      {grupos.map((g) => (
        <View key={g} style={{ gap: 8 }}>
          <Subtitulo>{g}</Subtitulo>
          {descs
            .filter((d) => d.grupo === g)
            .map((d) => {
              const on = !!activo[d.clave];
              return (
                <Tarjeta key={d.clave} style={on ? { borderColor: C.azul } : undefined}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: C.texto }}>{d.label}</Text>
                      {!on && (
                        <Text style={{ fontSize: 13, color: C.gris }}>
                          {NOMBRE_HEREDADO[ambito]}: {mostrar(d, heredado[d.clave], heredado.moneda, formulaMeta)}
                        </Text>
                      )}
                    </View>
                    {!soloLectura && (
                      <View style={{ alignItems: 'center' }}>
                        <Switch
                          value={on}
                          onValueChange={(v) => {
                            setActivo((a) => ({ ...a, [d.clave]: v }));
                            if (v) setBorrador((b) => ({ ...b, [d.clave]: aBorrador(d, heredado[d.clave]) }));
                          }}
                          trackColor={{ true: C.azul, false: C.linea }}
                          thumbColor={C.blanco}
                        />
                        <Text style={{ fontSize: 10, color: C.gris }}>Personalizar</Text>
                      </View>
                    )}
                  </View>
                  {on && (
                    <Editor
                      d={d}
                      valor={borrador[d.clave]}
                      onChange={(v) => setBorrador((b) => ({ ...b, [d.clave]: v }))}
                      editable={!soloLectura}
                      moneda={heredado.moneda}
                    />
                  )}
                  {on && d.ayuda ? <Text style={s.ayuda}>{d.ayuda}</Text> : null}
                </Tarjeta>
              );
            })}
        </View>
      ))}
      {!soloLectura && (
        <Boton titulo={guardando ? 'Guardando…' : 'Guardar configuración'} icono="save" onPress={guardar} disabled={guardando} />
      )}
    </View>
  );
}

function Editor({
  d,
  valor,
  onChange,
  editable,
  moneda,
}: {
  d: Descriptor;
  valor: unknown;
  onChange: (v: unknown) => void;
  editable: boolean;
  moneda: string;
}) {
  switch (d.tipo) {
    case 'opcion':
      return <Segmento opciones={d.opciones ?? []} valor={String(valor)} onChange={onChange} />;
    case 'bool':
      return (
        <Segmento
          opciones={[
            { valor: 'si', label: 'Sí' },
            { valor: 'no', label: 'No' },
          ]}
          valor={valor ? 'si' : 'no'}
          onChange={(v) => onChange(v === 'si')}
        />
      );
    case 'dias': {
      const sel = (valor as number[]) ?? [];
      return (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {DIAS_CORTOS.map((l, i) => {
            const n = i + 1;
            const on = sel.includes(n);
            return (
              <Pressable
                key={l}
                disabled={!editable}
                onPress={() => onChange(on ? sel.filter((x) => x !== n) : [...sel, n].sort())}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 8,
                  alignItems: 'center',
                  backgroundColor: on ? C.verde : C.grisClaro,
                }}>
                <Text style={{ color: on ? C.blanco : C.gris, fontWeight: '700' }}>{l}</Text>
              </Pressable>
            );
          })}
        </View>
      );
    }
    case 'alertas': {
      const v = (valor as Record<TipoAlerta, boolean>) ?? {};
      return (
        <View style={{ gap: 4 }}>
          {TIPOS_ALERTA.map((t) => (
            <View key={t} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: C.texto, fontSize: 14 }}>{NOMBRE_ALERTA[t]}</Text>
              <Switch
                value={!!v[t]}
                onValueChange={(x) => onChange({ ...v, [t]: x })}
                trackColor={{ true: C.verde, false: C.linea }}
                thumbColor={C.blanco}
              />
            </View>
          ))}
        </View>
      );
    }
    default:
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TextInput
            editable={editable}
            value={String(valor ?? '')}
            onChangeText={onChange}
            keyboardType={d.tipo === 'numero' || d.tipo === 'numeroNulo' ? 'decimal-pad' : d.tipo === 'hora' ? 'numbers-and-punctuation' : 'default'}
            placeholder={d.tipo === 'hora' ? 'HH:MM' : d.tipo === 'numeroNulo' ? 'Vacío = fórmula' : ''}
            placeholderTextColor="#9AA5AB"
            style={[s.input, { flex: 1 }]}
          />
          {d.unidad ? <Text style={{ color: C.gris }}>{d.unidad.replace('$', moneda)}</Text> : null}
        </View>
      );
  }
}
