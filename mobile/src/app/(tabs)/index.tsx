import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { contarAlertasNoLeidas } from '@/db/repositorio';
import { evaluarDiarias } from '@/services/alertas';
import { useApp, usePeriodo } from '@/state/app';
import {
  Aviso,
  Barra,
  Boton,
  Dato,
  Datos,
  Etiqueta,
  Fila,
  Pantalla,
  SelectorMes,
  Subtitulo,
  Tarjeta,
  Texto,
  Vacio,
} from '@/ui/componentes';
import { C, dias, dinero, fechaCorta, kg, num, pct } from '@/ui/tema';

export default function Inicio() {
  const db = useSQLiteContext();
  const { anio, mes, irMesAnterior, irMesSiguiente } = useApp();
  const { datos: d } = usePeriodo();
  const [noLeidas, setNoLeidas] = useState(0);

  // Alertas diarias (riesgo, fin de mes, sin registro) al abrir el mes actual.
  useEffect(() => {
    if (!d) return;
    evaluarDiarias(db, d).then(() => contarAlertasNoLeidas(db).then(setNoLeidas));
  }, [db, d]);

  useFocusEffect(
    useCallback(() => {
      contarAlertasNoLeidas(db).then(setNoLeidas);
    }, [db]),
  );

  const cumplieron = d?.trabajadores.filter((x) => x.r.estado === 'META_COMPLETA').length ?? 0;

  return (
    <Pantalla>
      <SelectorMes anio={anio} mes={mes} onAnterior={irMesAnterior} onSiguiente={irMesSiguiente} />
      {noLeidas > 0 && (
        <Aviso
          tipo="alerta"
          texto={`Tienes ${noLeidas} alerta${noLeidas === 1 ? '' : 's'} sin leer`}
          onPress={() => router.push('/alertas')}
        />
      )}
      {d?.cerrado && <Aviso tipo="ok" texto="Mes cerrado: los pagos ya fueron calculados y no se puede editar." />}

      {d && (
        <Datos>
          <Dato label="Días laborables" valor={`${d.diasLaborables}`} />
          <Dato label="Meta mensual" valor={kg(d.meta)} color={C.azul} />
          <Dato label="Total producido" valor={kg(d.totalMes)} color={C.verde} />
          <Dato label="Cumplieron" valor={`${cumplieron} / ${d.trabajadores.length}`} />
        </Datos>
      )}

      <Subtitulo>Trabajadores</Subtitulo>
      {d && d.trabajadores.length === 0 && (
        <Vacio texto="Aún no hay trabajadores registrados.">
          <Boton titulo="Registrar trabajador" icono="person-add" onPress={() => router.push('/trabajadores/nuevo')} />
        </Vacio>
      )}
      {d?.trabajadores.map(({ t, r, cfg }) => (
        <Tarjeta
          key={t.id}
          onPress={() => router.push(`/trabajadores/${t.id}`)}
          style={r.estado === 'META_COMPLETA' ? { backgroundColor: C.verdeClaro, borderColor: C.verde } : undefined}>
          <Fila style={{ justifyContent: 'space-between' }}>
            <Texto negrita tam={17}>
              {t.nombre}
              {t.activo ? '' : ' (inactivo)'}
            </Texto>
            <Etiqueta estado={r.estado} />
          </Fila>
          <Barra valor={r.avance} />
          <Fila style={{ justifyContent: 'space-between' }}>
            <Texto tenue tam={14}>
              {num(r.acumulado)} / {kg(r.meta)}
            </Texto>
            <Texto negrita tam={14} color={r.avance >= 1 ? C.verde : C.azul}>
              {pct(r.avance)}
            </Texto>
          </Fila>
          {r.estado === 'META_COMPLETA' ? (
            <Texto tam={14} color={C.verde}>
              Cumplió el {fechaCorta(r.diaCumplimiento)} en {dias(r.diasHastaMeta)} · Pago {dinero(r.pagoNeto, cfg.moneda)}
            </Texto>
          ) : (
            <View>
              <Texto tam={14} tenue>
                Faltan {kg(r.faltante)}
                {r.fechaProyectada ? ` · cumpliría el ${fechaCorta(r.fechaProyectada)}` : ''}
              </Texto>
            </View>
          )}
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
