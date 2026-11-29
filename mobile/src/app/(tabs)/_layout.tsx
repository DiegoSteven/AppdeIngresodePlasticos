import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { C } from '@/ui/tema';

type Icono = ComponentProps<typeof Ionicons>['name'];

function icono(nombre: Icono) {
  function IconoTab({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={nombre} color={color as string} size={size} />;
  }
  return IconoTab;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: C.verde },
        headerTintColor: C.blanco,
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: C.verde,
        tabBarInactiveTintColor: C.gris,
        tabBarStyle: { backgroundColor: C.blanco },
        sceneStyle: { backgroundColor: C.fondo },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Inicio', headerTitle: 'Control de Corte', tabBarIcon: icono('home') }} />
      <Tabs.Screen name="registro" options={{ title: 'Registro', headerTitle: 'Registro diario', tabBarIcon: icono('create') }} />
      <Tabs.Screen name="metricas" options={{ title: 'Métricas', tabBarIcon: icono('stats-chart') }} />
      <Tabs.Screen name="simulador" options={{ title: 'Simulador', tabBarIcon: icono('calculator') }} />
      <Tabs.Screen name="mas" options={{ title: 'Más', tabBarIcon: icono('menu') }} />
    </Tabs>
  );
}
