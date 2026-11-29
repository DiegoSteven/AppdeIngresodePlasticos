import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CANAL = 'alertas';
const ID_RECORDATORIO = 'recordatorio-registro';
let listo = false;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Crea el canal de Android y pide permiso (Android 13+ necesita el canal antes del permiso). */
export async function prepararNotificaciones(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CANAL, {
        name: 'Alertas de producción',
        // eslint-disable-next-line import/namespace -- reexportado desde NotificationChannelManager.types
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#2E7D32',
      });
    }
    const actual = await Notifications.getPermissionsAsync();
    let concedido = actual.granted;
    if (!concedido && actual.canAskAgain) {
      const pedido = await Notifications.requestPermissionsAsync();
      concedido = pedido.granted;
    }
    listo = concedido;
    return concedido;
  } catch {
    return false;
  }
}

/** Notificación local inmediata. */
export async function notificar(titulo: string, cuerpo: string): Promise<void> {
  if (!listo) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title: titulo, body: cuerpo },
      trigger: null,
    });
  } catch {
    // Sin permiso o plataforma sin soporte: la alerta igual queda en el centro de alertas.
  }
}

/** Recordatorio diario a la hora configurada ("18:00"). activo=false lo cancela. */
export async function programarRecordatorio(hora: string, activo: boolean): Promise<void> {
  if (!listo) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(ID_RECORDATORIO);
  } catch {
    // no existía
  }
  if (!activo) return;
  const [h, m] = hora.split(':').map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: ID_RECORDATORIO,
      content: {
        title: 'Registro de kg',
        body: 'Recuerda registrar los kilos producidos hoy por cada trabajador.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: h,
        minute: m,
        ...(Platform.OS === 'android' ? { channelId: CANAL } : {}),
      },
    });
  } catch {
    // ignorar
  }
}
