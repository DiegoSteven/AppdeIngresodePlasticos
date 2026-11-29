import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { listarTrabajadores, type Trabajador } from '@/db/repositorio';
import { usePeriodo } from '@/state/app';
import { Boton, Chip, EnlaceFila, Pantalla, Texto, Vacio } from '@/ui/componentes';
import { C, kg, pct } from '@/ui/tema';

export default function Trabajadores() {
  const db = useSQLiteContext();
  const { datos } = usePeriodo();
  const [lista, setLista] = useState<Trabajador[]>([]);

  useFocusEffect(
    useCallback(() => {
      listarTrabajadores(db, true).then(setLista);
    }, [db]),
  );

  return (
    <Pantalla>
      <Boton titulo="Nuevo trabajador" icono="person-add" onPress={() => router.push('/trabajadores/nuevo')} />
      {lista.length === 0 && <Vacio texto="Registra a cada trabajador para llevar lo que produce cada uno." />}
      {lista.map((t) => {
        const x = datos?.trabajadores.find((y) => y.t.id === t.id);
        const sub = x
          ? `${kg(x.r.acumulado)} este mes · ${pct(x.r.avance)}`
          : t.activo
            ? 'Sin registros este mes'
            : 'Inactivo';
        return (
          <EnlaceFila
            key={t.id}
            icono={t.activo ? 'person' : 'person-outline'}
            titulo={t.nombre}
            subtitulo={sub}
            onPress={() => router.push(`/trabajadores/${t.id}`)}
          />
        );
      })}
      {lista.some((t) => !t.activo) && (
        <Texto tenue tam={12} centro>
          Los trabajadores inactivos no aparecen en el registro diario pero conservan su historial.
        </Texto>
      )}
      {lista.length > 0 && <Chip texto={`${lista.filter((t) => t.activo).length} activos`} color={C.verde} fondo={C.verdeClaro} />}
    </Pantalla>
  );
}
