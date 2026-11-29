import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { contarAlertasNoLeidas, listarTrabajadores } from '@/db/repositorio';
import { cargarDatosEjemplo } from '@/services/ejemplo';
import { compartirCsv } from '@/services/exportar';
import { useApp, usePeriodo } from '@/state/app';
import { EnlaceFila, Pantalla, Subtitulo, Texto } from '@/ui/componentes';
import { nombreMes } from '@/ui/tema';

export default function Mas() {
  const db = useSQLiteContext();
  const { anio, mes, refrescar } = useApp();
  const { datos } = usePeriodo();
  const [noLeidas, setNoLeidas] = useState(0);
  const [nTrab, setNTrab] = useState(0);

  useFocusEffect(
    useCallback(() => {
      contarAlertasNoLeidas(db).then(setNoLeidas);
      listarTrabajadores(db).then((t) => setNTrab(t.length));
    }, [db]),
  );

  return (
    <Pantalla>
      <Subtitulo>Gestión</Subtitulo>
      <EnlaceFila
        icono="people"
        titulo="Trabajadores"
        subtitulo={`${nTrab} registrados · fichas, ausencias e historial`}
        onPress={() => router.push('/trabajadores')}
      />
      <EnlaceFila
        icono="calendar"
        titulo="Calendario del mes"
        subtitulo={`Feriados y días adicionales de ${nombreMes(anio, mes)}`}
        onPress={() => router.push('/calendario')}
      />
      <EnlaceFila
        icono="cash"
        titulo="Pagos y cierre de mes"
        subtitulo="Pago neto por trabajador, cerrar mes"
        onPress={() => router.push('/pagos')}
      />
      <EnlaceFila
        icono="notifications"
        titulo="Alertas"
        subtitulo="Historial de avisos"
        insignia={noLeidas}
        onPress={() => router.push('/alertas')}
      />
      <EnlaceFila
        icono="settings"
        titulo="Configuración"
        subtitulo="Variables generales y del mes"
        onPress={() => router.push('/configuracion')}
      />
      <EnlaceFila
        icono="share-social"
        titulo="Exportar CSV"
        subtitulo={`Resumen y kg diarios de ${nombreMes(anio, mes)}`}
        onPress={async () => {
          if (!datos) return;
          try {
            await compartirCsv(datos);
          } catch (e) {
            Alert.alert('No se pudo exportar', e instanceof Error ? e.message : String(e));
          }
        }}
      />
      {nTrab === 0 && (
        <>
          <Subtitulo>Demo</Subtitulo>
          <EnlaceFila
            icono="flask"
            titulo="Cargar datos de ejemplo"
            subtitulo="Trabajadores y kilos de la hoja de octubre 2026"
            onPress={async () => {
              await cargarDatosEjemplo(db);
              refrescar();
              Alert.alert('Listo', 'Se cargaron los datos de octubre 2026. Cambia el mes a Octubre en Inicio.');
              listarTrabajadores(db).then((t) => setNTrab(t.length));
            }}
          />
        </>
      )}
      <Texto tenue tam={12} centro>
        Versión demo offline · los datos se guardan solo en este teléfono
      </Texto>
    </Pantalla>
  );
}
