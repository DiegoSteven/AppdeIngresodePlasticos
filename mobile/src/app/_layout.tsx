import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { leerParametros } from '@/db/repositorio';
import { migrar, NOMBRE_BD } from '@/db/esquema';
import { resolverConfig } from '@/domain/calculos';
import { prepararNotificaciones, programarRecordatorio } from '@/services/notificaciones';
import { ProveedorApp } from '@/state/app';
import { C } from '@/ui/tema';

SplashScreen.preventAutoHideAsync();

function Inicializar() {
  const db = useSQLiteContext();
  useEffect(() => {
    SplashScreen.hideAsync();
    (async () => {
      if (await prepararNotificaciones()) {
        const cfg = resolverConfig(await leerParametros(db, 'GLOBAL'));
        await programarRecordatorio(cfg.horaRecordatorio, cfg.alertasActivas.RECORDATORIO);
      }
    })();
  }, [db]);
  return null;
}

const opcionesEncabezado = {
  headerStyle: { backgroundColor: C.verde },
  headerTintColor: C.blanco,
  headerTitleStyle: { fontWeight: '700' as const },
};

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={NOMBRE_BD} onInit={migrar}>
      <ProveedorApp>
        <Inicializar />
        <StatusBar style="light" />
        <Stack screenOptions={{ ...opcionesEncabezado, contentStyle: { backgroundColor: C.fondo } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="trabajadores/index" options={{ title: 'Trabajadores' }} />
          <Stack.Screen name="trabajadores/[id]" options={{ title: 'Trabajador' }} />
          <Stack.Screen name="calendario" options={{ title: 'Calendario del mes' }} />
          <Stack.Screen name="pagos" options={{ title: 'Pagos y cierre' }} />
          <Stack.Screen name="alertas" options={{ title: 'Alertas' }} />
          <Stack.Screen name="configuracion" options={{ title: 'Configuración' }} />
        </Stack>
      </ProveedorApp>
    </SQLiteProvider>
  );
}
