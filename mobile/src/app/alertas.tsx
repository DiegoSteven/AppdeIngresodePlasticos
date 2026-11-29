import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { TipoAlerta } from '@/domain/calculos';
import { listarAlertas, marcarAlertasLeidas, type Alerta } from '@/db/repositorio';
import { NOMBRE_ALERTA } from '@/services/alertas';
import { Boton, Fila, Pantalla, Tarjeta, Texto, Vacio } from '@/ui/componentes';
import { C, fecha } from '@/ui/tema';

const COLOR: Record<TipoAlerta, string> = {
  META_CUMPLIDA: C.verde,
  EQUIPO_COMPLETO: C.verde,
  HITO: C.azul,
  RIESGO: C.ambar,
  KG_BAJO: C.ambar,
  FIN_MES: C.ambar,
  RECORDATORIO: C.gris,
};

export default function Alertas() {
  const db = useSQLiteContext();
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [filtro, setFiltro] = useState<TipoAlerta | 'TODAS'>('TODAS');

  const cargar = useCallback(() => listarAlertas(db).then(setAlertas), [db]);
  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  const tipos = Array.from(new Set(alertas.map((a) => a.tipo)));
  const visibles = filtro === 'TODAS' ? alertas : alertas.filter((a) => a.tipo === filtro);
  const noLeidas = alertas.filter((a) => !a.leida).length;

  return (
    <Pantalla>
      {tipos.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {(['TODAS', ...tipos] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => setFiltro(t)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 16,
                backgroundColor: filtro === t ? C.azul : C.azulClaro,
              }}>
              <Text style={{ color: filtro === t ? C.blanco : C.azul, fontWeight: '600', fontSize: 13 }}>
                {t === 'TODAS' ? 'Todas' : NOMBRE_ALERTA[t]}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {noLeidas > 0 && (
        <Boton
          tipo="secundario"
          compacto
          titulo={`Marcar ${noLeidas} como leídas`}
          icono="checkmark-done"
          onPress={async () => {
            await marcarAlertasLeidas(db);
            cargar();
          }}
        />
      )}
      {visibles.length === 0 && <Vacio texto="No hay alertas todavía. Aparecerán al registrar kilos." />}
      {visibles.map((a) => (
        <Tarjeta
          key={a.id}
          onPress={async () => {
            if (!a.leida) {
              await marcarAlertasLeidas(db, a.id);
              cargar();
            }
            if (a.trabajador_id) router.push(`/trabajadores/${a.trabajador_id}`);
          }}
          style={{ borderLeftWidth: 5, borderLeftColor: COLOR[a.tipo], opacity: a.leida ? 0.65 : 1 }}>
          <Fila style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: COLOR[a.tipo], fontWeight: '700', fontSize: 12 }}>{NOMBRE_ALERTA[a.tipo].toUpperCase()}</Text>
            <Fila>
              {!a.leida && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.ambar }} />}
              <Texto tenue tam={12}>
                {fecha(a.fecha)}
              </Texto>
            </Fila>
          </Fila>
          <Texto negrita>{a.titulo}</Texto>
          <Texto tam={14}>{a.mensaje}</Texto>
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
