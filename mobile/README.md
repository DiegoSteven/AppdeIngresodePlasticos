# Control de Corte – App móvil (Etapa 1: demo offline)

App en React Native (Expo SDK 58) para registrar los kg producidos por día por cada trabajador,
avisar cuando se cumple la meta mensual, calcular el pago (USD 480 − USD 3 de almuerzo por día)
y simular escenarios. Los datos se guardan en SQLite dentro del teléfono.

Plan y fórmulas: `../docs/Plan_Arquitectura_App_Control_Corte.pdf`.

## Probar en el teléfono

```bash
cd mobile
npm install
npx expo start
```

Escanear el QR con **Expo Go** (Android/iOS). SQLite y las notificaciones locales funcionan en Expo Go.
Para una demo rápida: pestaña **Más → Cargar datos de ejemplo** (carga la hoja de octubre 2026) y
cambiar el mes a Octubre en Inicio.

Generar un APK instalable: `npx eas-cli@latest build -p android --profile preview` (requiere cuenta Expo).

## Comandos

| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas de las fórmulas contra el Excel (runner nativo de Node 22+) |
| `npm run typecheck` | Revisión de tipos TypeScript |
| `npm run lint` | ESLint |
| `npx expo start --web` | Versión web (útil para revisar pantallas; exportar CSV no funciona en web) |

## Estructura

```
src/
  app/                    Pantallas (Expo Router)
    (tabs)/               Inicio · Registro · Métricas · Simulador · Más
    trabajadores/         Lista y ficha (resumen, ausencias, variables propias, datos)
    calendario.tsx        Feriados ("No") y días adicionales ("Sí")
    pagos.tsx             Pago por trabajador, cerrar/reabrir mes, exportar CSV
    alertas.tsx           Centro de alertas
    configuracion.tsx     Variables generales y del mes
  domain/calculos.ts      Fórmulas puras (sección 2 del plan) + calculos.test.ts
  db/                     Esquema SQLite (migraciones) y repositorio
  services/               Carga del mes, motor de alertas, notificaciones, CSV, datos de ejemplo
  ui/                     Tema verde/blanco/azul, componentes, formulario de configuración
```

## Reglas principales

- **Variables configurables** en tres niveles con prioridad *Trabajador > Mes > General > valor por defecto*.
  Si una variable queda vacía se usa la fórmula (p. ej. meta = días laborables × meta diaria).
- **Mes cerrado**: guarda los pagos y una copia de la configuración usada; cambios posteriores no lo alteran.
- **Alertas** (sin duplicados, tabla `alertas`): meta cumplida, hitos de avance, día con bajo rendimiento,
  equipo completo (al guardar kg); trabajador en riesgo, fin de mes y día sin registro (al abrir la app);
  recordatorio diario programado como notificación local.
- Todas las tablas usan `id` UUID y `updated_at` para la sincronización de la Etapa 2 (servidor + PostgreSQL).
