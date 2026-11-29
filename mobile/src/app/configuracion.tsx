import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

import { CONFIG_DEFECTO, resolverConfig, type ClaveConfig } from '@/domain/calculos';
import { guardarParametro, refMes } from '@/db/repositorio';
import { programarRecordatorio } from '@/services/notificaciones';
import { useApp, usePeriodo } from '@/state/app';
import { Aviso, Pantalla, Segmento, SelectorMes } from '@/ui/componentes';
import { FormularioConfig } from '@/ui/FormularioConfig';
import { kg, nombreMes } from '@/ui/tema';

export default function Configuracion() {
  const db = useSQLiteContext();
  const { anio, mes, irMesAnterior, irMesSiguiente, refrescar } = useApp();
  const { datos: d, recargar } = usePeriodo();
  const [ambito, setAmbito] = useState<'GLOBAL' | 'MES'>('GLOBAL');

  if (!d) return <Pantalla>{null}</Pantalla>;

  async function guardar(cambios: Partial<Record<ClaveConfig, unknown>>) {
    const ref = ambito === 'GLOBAL' ? '' : refMes(anio, mes);
    await db.withTransactionAsync(async () => {
      for (const [clave, valor] of Object.entries(cambios)) {
        await guardarParametro(db, ambito, ref, clave as ClaveConfig, valor);
      }
    });
    const nuevo = await recargar();
    refrescar();
    if (ambito === 'GLOBAL') {
      const cfg = resolverConfig(nuevo.paramsGlobal);
      await programarRecordatorio(cfg.horaRecordatorio, cfg.alertasActivas.RECORDATORIO);
    }
  }

  const formulaMeta = `Fórmula: ${d.diasLaborables} días × ${kg(d.cfg.metaDiaria)} = ${kg(d.diasLaborables * d.cfg.metaDiaria)}`;

  return (
    <Pantalla>
      <Segmento
        opciones={[
          { valor: 'GLOBAL', label: 'General' },
          { valor: 'MES', label: 'Solo este mes' },
        ]}
        valor={ambito}
        onChange={setAmbito}
      />
      {ambito === 'GLOBAL' ? (
        <>
          <Aviso texto="Valores generales: aplican a todos los meses y trabajadores, salvo que se personalicen en un mes o en la ficha de un trabajador. Si no se personaliza, se usa el valor por defecto." />
          <FormularioConfig ambito="GLOBAL" heredado={CONFIG_DEFECTO} propios={d.paramsGlobal} onGuardar={guardar} />
        </>
      ) : (
        <>
          <SelectorMes anio={anio} mes={mes} onAnterior={irMesAnterior} onSiguiente={irMesSiguiente} />
          <Aviso
            texto={`Cambios solo para ${nombreMes(anio, mes)}. Lo que no se personalice usa el valor general. Los feriados y días adicionales se marcan en Calendario.`}
          />
          {d.cerrado && <Aviso tipo="ok" texto="Mes cerrado: se muestran los valores con los que se pagó." />}
          <FormularioConfig
            ambito="MES"
            heredado={d.cfgGlobal}
            propios={d.paramsMes}
            onGuardar={guardar}
            formulaMeta={formulaMeta}
            soloLectura={d.cerrado}
          />
        </>
      )}
    </Pantalla>
  );
}
