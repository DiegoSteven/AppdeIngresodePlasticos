import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert } from 'react-native';

import {
  cerrarMes,
  leerParametros,
  leerParametrosTrabajadores,
  reabrirMes,
  refMes,
} from '@/db/repositorio';
import { compartirCsv } from '@/services/exportar';
import { useApp, usePeriodo } from '@/state/app';
import {
  Aviso,
  Boton,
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
import { C, dias, dinero, fecha, kg, nombreMes, pct } from '@/ui/tema';

export default function Pagos() {
  const db = useSQLiteContext();
  const { anio, mes, irMesAnterior, irMesSiguiente, refrescar } = useApp();
  const { datos: d } = usePeriodo();
  if (!d) return <Pantalla>{null}</Pantalla>;

  const moneda = d.cfg.moneda;
  const lista = d.trabajadores.filter((x) => x.t.activo === 1 || x.r.acumulado > 0);
  const totalNeto = lista.reduce((a, x) => a + x.r.pagoNeto, 0);
  const totalDescuento = lista.reduce((a, x) => a + x.r.descuentoAlmuerzo, 0);
  const pendientes = lista.filter((x) => x.r.estado !== 'META_COMPLETA');

  function confirmarCierre() {
    if (!d) return;
    const aviso = pendientes.length
      ? `\n\n${pendientes.length} trabajador(es) no cumplieron la meta y se pagarán según la regla "${
          d.cfg.modoPagoIncumplido === 'PROPORCIONAL' ? 'pago proporcional' : 'no se paga'
        }".`
      : '';
    Alert.alert(
      `Cerrar ${nombreMes(anio, mes)}`,
      `Se guardarán los pagos (total ${dinero(totalNeto, moneda)}) y los valores de configuración usados. El mes quedará bloqueado para edición.${aviso}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar mes',
          onPress: async () => {
            const [global, mesP, trab] = await Promise.all([
              leerParametros(db, 'GLOBAL'),
              leerParametros(db, 'MES', refMes(anio, mes)),
              leerParametrosTrabajadores(db),
            ]);
            await cerrarMes(
              db,
              anio,
              mes,
              { global, mes: mesP, trabajadores: trab },
              lista.map(({ t, r }) => ({
                trabajador_id: t.id,
                meta: r.meta,
                acumulado: r.acumulado,
                fecha_cumplimiento: r.diaCumplimiento,
                dias_trabajados: r.diasDescuento,
                descuento: r.descuentoAlmuerzo,
                pago_base: r.pagoBase,
                pago_excedente: r.pagoExcedente,
                pago_neto: r.pagoNeto,
              })),
            );
            refrescar();
          },
        },
      ],
    );
  }

  return (
    <Pantalla>
      <SelectorMes anio={anio} mes={mes} onAnterior={irMesAnterior} onSiguiente={irMesSiguiente} />
      {d.cerrado ? (
        <Aviso tipo="ok" texto="Mes cerrado. Los pagos están congelados con la configuración usada al cerrar." />
      ) : (
        <Aviso texto="Pagos calculados en vivo. Al cerrar el mes quedan guardados y no cambian aunque se modifique la configuración." />
      )}
      <Datos>
        <Dato label="Total a pagar" valor={dinero(totalNeto, moneda)} color={C.verde} />
        <Dato label="Descuento almuerzos" valor={dinero(totalDescuento, moneda)} color={C.azul} />
      </Datos>

      <Subtitulo>Detalle por trabajador</Subtitulo>
      {lista.length === 0 && <Vacio texto="Sin trabajadores en este mes." />}
      {lista.map(({ t, r, cfg }) => (
        <Tarjeta key={t.id} onPress={() => router.push(`/trabajadores/${t.id}`)}>
          <Fila style={{ justifyContent: 'space-between' }}>
            <Texto negrita tam={16}>
              {t.nombre}
            </Texto>
            <Etiqueta estado={r.estado} />
          </Fila>
          <Par label="Meta / acumulado" valor={`${kg(r.meta)} / ${kg(r.acumulado)} (${pct(r.avance)})`} />
          <Par label="Día de cumplimiento" valor={fecha(r.diaCumplimiento)} />
          <Par label={r.estado === 'META_COMPLETA' ? 'Pago por meta' : 'Pago base (no cumplió)'} valor={dinero(r.pagoBase, cfg.moneda)} />
          {r.pagoExcedente > 0 && (
            <Par label={`Excedente ${kg(r.excedente)}`} valor={`+ ${dinero(r.pagoExcedente, cfg.moneda)}`} />
          )}
          <Par
            label={`Almuerzo ${dias(r.diasDescuento)} × ${dinero(cfg.costoAlmuerzo, cfg.moneda)}`}
            valor={`− ${dinero(r.descuentoAlmuerzo, cfg.moneda)}`}
          />
          <Par label="Pago neto" valor={dinero(r.pagoNeto, cfg.moneda)} negrita />
        </Tarjeta>
      ))}

      {lista.length > 0 && (
        <>
          <Boton
            tipo="secundario"
            titulo="Exportar CSV"
            icono="share-social"
            onPress={async () => {
              try {
                await compartirCsv(d);
              } catch (e) {
                Alert.alert('No se pudo exportar', e instanceof Error ? e.message : String(e));
              }
            }}
          />
          {d.cerrado ? (
            <Boton
              tipo="peligro"
              titulo="Reabrir mes"
              icono="lock-open"
              onPress={() =>
                Alert.alert('Reabrir mes', 'Los pagos se volverán a calcular con la configuración actual.', [
                  { text: 'Cancelar', style: 'cancel' },
                  {
                    text: 'Reabrir',
                    style: 'destructive',
                    onPress: async () => {
                      await reabrirMes(db, anio, mes);
                      refrescar();
                    },
                  },
                ])
              }
            />
          ) : (
            <Boton titulo="Cerrar mes y guardar pagos" icono="lock-closed" onPress={confirmarCierre} />
          )}
        </>
      )}
    </Pantalla>
  );
}
