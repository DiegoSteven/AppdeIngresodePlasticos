import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Estado, Semaforo } from '@/domain/calculos';
import { C, nombreMes } from './tema';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function Pantalla({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  if (!scroll) return <View style={[s.pantalla, s.contenido]}>{children}</View>;
  return (
    <SafeAreaView edges={['bottom']} style={s.pantalla}>
      <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Tarjeta({
  children,
  onPress,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.tarjeta, style, pressed && { opacity: 0.7 }]}>
        {children}
      </Pressable>
    );
  return <View style={[s.tarjeta, style]}>{children}</View>;
}

export function Titulo({ children, color = C.texto }: { children: ReactNode; color?: string }) {
  return <Text style={[s.titulo, { color }]}>{children}</Text>;
}

export function Subtitulo({ children }: { children: ReactNode }) {
  return <Text style={s.subtitulo}>{children}</Text>;
}

export function Texto({
  children,
  tenue,
  negrita,
  color,
  tam,
  centro,
}: {
  children: ReactNode;
  tenue?: boolean;
  negrita?: boolean;
  color?: string;
  tam?: number;
  centro?: boolean;
}) {
  return (
    <Text
      style={{
        color: color ?? (tenue ? C.gris : C.texto),
        fontWeight: negrita ? '700' : '400',
        fontSize: tam ?? 15,
        textAlign: centro ? 'center' : 'left',
      }}>
      {children}
    </Text>
  );
}

export function Fila({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[s.fila, style]}>{children}</View>;
}

export function Boton({
  titulo,
  onPress,
  tipo = 'primario',
  icono,
  disabled,
  compacto,
}: {
  titulo: string;
  onPress: () => void;
  tipo?: 'primario' | 'secundario' | 'azul' | 'peligro' | 'texto';
  icono?: IconName;
  disabled?: boolean;
  compacto?: boolean;
}) {
  const fondo =
    tipo === 'primario' ? C.verde : tipo === 'azul' ? C.azul : tipo === 'peligro' ? C.rojo : 'transparent';
  const colorTexto = tipo === 'secundario' ? C.azul : tipo === 'texto' ? C.azul : C.blanco;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.boton,
        compacto && s.botonCompacto,
        { backgroundColor: fondo, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        tipo === 'secundario' && { borderWidth: 1.5, borderColor: C.azul },
      ]}>
      {icono && <Ionicons name={icono} size={compacto ? 16 : 20} color={colorTexto} />}
      <Text style={[s.botonTexto, { color: colorTexto }, compacto && { fontSize: 14 }]}>{titulo}</Text>
    </Pressable>
  );
}

const ESTILO_ESTADO: Record<string, { fondo: string; texto: string; label: string }> = {
  META_COMPLETA: { fondo: C.verde, texto: C.blanco, label: 'META COMPLETA' },
  PENDIENTE: { fondo: C.azul, texto: C.blanco, label: 'PENDIENTE' },
  SIN_META: { fondo: C.grisClaro, texto: C.gris, label: 'SIN META' },
  CUMPLIO: { fondo: C.verde, texto: C.blanco, label: 'Cumplió' },
  EN_CAMINO: { fondo: C.azul, texto: C.blanco, label: 'En camino' },
  EN_RIESGO: { fondo: C.ambar, texto: C.blanco, label: 'En riesgo' },
  SIN_DATOS: { fondo: C.grisClaro, texto: C.gris, label: 'Sin datos' },
  NO_CUMPLIO: { fondo: C.rojo, texto: C.blanco, label: 'No cumplió' },
};

export function Etiqueta({ estado }: { estado: Estado | Semaforo }) {
  const e = ESTILO_ESTADO[estado];
  return (
    <View style={[s.etiqueta, { backgroundColor: e.fondo }]}>
      <Text style={{ color: e.texto, fontSize: 12, fontWeight: '700' }}>{e.label}</Text>
    </View>
  );
}

export function Chip({ texto, color = C.azul, fondo = C.azulClaro }: { texto: string; color?: string; fondo?: string }) {
  return (
    <View style={[s.etiqueta, { backgroundColor: fondo }]}>
      <Text style={{ color, fontSize: 12, fontWeight: '600' }}>{texto}</Text>
    </View>
  );
}

export function Barra({ valor, color }: { valor: number; color?: string }) {
  const v = Math.max(0, Math.min(1, valor));
  return (
    <View style={s.barraFondo}>
      <View
        style={[s.barraRelleno, { width: `${v * 100}%`, backgroundColor: color ?? (valor >= 1 ? C.verde : C.azul) }]}
      />
    </View>
  );
}

export function Dato({ label, valor, color = C.texto }: { label: string; valor: string; color?: string }) {
  return (
    <View style={s.dato}>
      <Text style={s.datoLabel}>{label}</Text>
      <Text style={[s.datoValor, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Text>
    </View>
  );
}

export function Datos({ children }: { children: ReactNode }) {
  return <View style={s.datos}>{children}</View>;
}

export function Par({ label, valor, negrita }: { label: string; valor: string; negrita?: boolean }) {
  return (
    <View style={s.par}>
      <Text style={{ color: C.gris, fontSize: 14, flex: 1 }}>{label}</Text>
      <Text style={{ color: C.texto, fontSize: 14, fontWeight: negrita ? '700' : '500' }}>{valor}</Text>
    </View>
  );
}

export function SelectorMes({
  anio,
  mes,
  onAnterior,
  onSiguiente,
}: {
  anio: number;
  mes: number;
  onAnterior: () => void;
  onSiguiente: () => void;
}) {
  return (
    <View style={s.selector}>
      <Pressable onPress={onAnterior} hitSlop={12} style={s.selectorBtn} accessibilityRole="button" accessibilityLabel="Mes anterior">
        <Ionicons name="chevron-back" size={24} color={C.verde} />
      </Pressable>
      <Text style={s.selectorTexto}>{nombreMes(anio, mes)}</Text>
      <Pressable onPress={onSiguiente} hitSlop={12} style={s.selectorBtn} accessibilityRole="button" accessibilityLabel="Mes siguiente">
        <Ionicons name="chevron-forward" size={24} color={C.verde} />
      </Pressable>
    </View>
  );
}

export function Campo({
  label,
  value,
  onChangeText,
  placeholder,
  ayuda,
  teclado = 'default',
  multilinea,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  ayuda?: string;
  teclado?: KeyboardTypeOptions;
  multilinea?: boolean;
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.campoLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9AA5AB"
        keyboardType={teclado}
        multiline={multilinea}
        style={[s.input, multilinea && { minHeight: 70, textAlignVertical: 'top' }]}
      />
      {ayuda ? <Text style={s.ayuda}>{ayuda}</Text> : null}
    </View>
  );
}

export function Segmento<T extends string>({
  opciones,
  valor,
  onChange,
}: {
  opciones: { valor: T; label: string }[];
  valor: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={s.segmento}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            onPress={() => onChange(o.valor)}
            style={[s.segmentoOpcion, activo && { backgroundColor: C.azul }]}>
            <Text style={{ color: activo ? C.blanco : C.azul, fontWeight: '600', fontSize: 13, textAlign: 'center' }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function EnlaceFila({
  icono,
  titulo,
  subtitulo,
  onPress,
  insignia,
}: {
  icono: IconName;
  titulo: string;
  subtitulo?: string;
  onPress: () => void;
  insignia?: number;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.enlace, pressed && { backgroundColor: C.verdeClaro }]}>
      <View style={s.enlaceIcono}>
        <Ionicons name={icono} size={22} color={C.verde} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: C.texto }}>{titulo}</Text>
        {subtitulo ? <Text style={{ fontSize: 13, color: C.gris }}>{subtitulo}</Text> : null}
      </View>
      {insignia ? (
        <View style={s.insignia}>
          <Text style={{ color: C.blanco, fontWeight: '700', fontSize: 12 }}>{insignia}</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={20} color={C.gris} />
    </Pressable>
  );
}

export function Aviso({
  texto,
  tipo = 'info',
  onPress,
}: {
  texto: string;
  tipo?: 'info' | 'ok' | 'alerta';
  onPress?: () => void;
}) {
  const col =
    tipo === 'ok'
      ? { f: C.verdeClaro, b: C.verde }
      : tipo === 'alerta'
        ? { f: C.ambarClaro, b: C.ambar }
        : { f: C.azulClaro, b: C.azul };
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={[s.aviso, { backgroundColor: col.f, borderLeftColor: col.b }]}>
      <Text style={{ color: C.texto, fontSize: 14, flex: 1 }}>{texto}</Text>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={col.b} /> : null}
    </Pressable>
  );
}

export function Vacio({ texto, children }: { texto: string; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', padding: 24, gap: 12 }}>
      <Ionicons name="leaf-outline" size={40} color={C.verde} />
      <Text style={{ color: C.gris, textAlign: 'center', fontSize: 15 }}>{texto}</Text>
      {children}
    </View>
  );
}

export const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: C.fondo },
  contenido: { padding: 16, gap: 12, paddingBottom: 40 },
  tarjeta: {
    backgroundColor: C.blanco,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: C.linea,
    gap: 8,
  },
  titulo: { fontSize: 18, fontWeight: '700' },
  subtitulo: { fontSize: 13, fontWeight: '700', color: C.azul, textTransform: 'uppercase', marginTop: 8, letterSpacing: 0.5 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  botonCompacto: { paddingVertical: 8, paddingHorizontal: 12 },
  botonTexto: { fontSize: 16, fontWeight: '700' },
  etiqueta: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, alignSelf: 'flex-start' },
  barraFondo: { height: 10, backgroundColor: C.grisClaro, borderRadius: 5, overflow: 'hidden' },
  barraRelleno: { height: '100%', borderRadius: 5 },
  datos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dato: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: C.blanco,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: C.linea,
  },
  datoLabel: { fontSize: 12, color: C.gris, marginBottom: 2 },
  datoValor: { fontSize: 20, fontWeight: '700' },
  par: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, gap: 8 },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.blanco,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.linea,
    paddingVertical: 6,
  },
  selectorBtn: { paddingHorizontal: 14, paddingVertical: 6 },
  selectorTexto: { fontSize: 18, fontWeight: '700', color: C.texto },
  campoLabel: { fontSize: 13, color: C.gris, marginBottom: 4, fontWeight: '600' },
  input: {
    borderWidth: 1.5,
    borderColor: C.azul,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: C.blanco,
    color: C.texto,
  },
  ayuda: { fontSize: 12, color: C.gris, marginTop: 3 },
  segmento: { flexDirection: 'row', borderWidth: 1.5, borderColor: C.azul, borderRadius: 8, overflow: 'hidden' },
  segmentoOpcion: { flex: 1, paddingVertical: 8, paddingHorizontal: 4, justifyContent: 'center' },
  enlace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: C.blanco,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.linea,
  },
  enlaceIcono: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.verdeClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insignia: {
    backgroundColor: C.ambar,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  aviso: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 8, borderLeftWidth: 5, gap: 8 },
});
