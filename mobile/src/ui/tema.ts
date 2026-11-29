/** Paleta de reciclaje: verde, blanco y azul (sección 4 del plan). */
export const C = {
  verde: '#2E7D32',
  verdeClaro: '#E8F5E9',
  azul: '#1565C0',
  azulClaro: '#E3F2FD',
  blanco: '#FFFFFF',
  fondo: '#F4F7F5',
  texto: '#1F2A30',
  gris: '#607D8B',
  grisClaro: '#ECEFF1',
  linea: '#DDE3E6',
  ambar: '#E65100',
  ambarClaro: '#FFF3E0',
  rojo: '#C62828',
  rojoClaro: '#FFEBEE',
} as const;

export const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const DIAS_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const DIAS_NOMBRE = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

function miles(entero: string): string {
  return entero.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** 13243.5 → "13 243,5" */
export function num(n: number, dec = 0): string {
  if (!isFinite(n)) return '—';
  const neg = n < 0;
  const [e, d] = Math.abs(n).toFixed(dec).split('.');
  return `${neg ? '−' : ''}${miles(e)}${d ? `,${d}` : ''}`;
}

export function kg(n: number): string {
  return `${num(n, Number.isInteger(Math.round(n * 100) / 100) ? 0 : 1)} kg`;
}

export function dinero(n: number, moneda = 'USD'): string {
  return `${moneda} ${num(n, 2)}`;
}

export function pct(avance: number): string {
  return `${num(avance * 100, 1)} %`;
}

/** '2026-10-30' → '30/10/2026' */
export function fecha(f: string | null | undefined): string {
  if (!f) return '—';
  const [y, m, d] = f.split('-');
  return `${d}/${m}/${y}`;
}

/** '2026-10-30' → '30/10' */
export function fechaCorta(f: string | null | undefined): string {
  if (!f) return '—';
  const [, m, d] = f.split('-');
  return `${d}/${m}`;
}

/** 1 → "1 día", 3 → "3 días" */
export function dias(n: number, sufijo = ''): string {
  return `${n} ${n === 1 ? 'día' : 'días'}${sufijo ? ` ${sufijo}` : ''}`;
}

export function nombreMes(anio: number, mes: number): string {
  return `${MESES[mes - 1]} ${anio}`;
}

/** Convierte texto del usuario ("1.320,5" o "1320.5") a número; vacío → null. */
export function leerNumero(texto: string): number | null {
  const t = texto.trim().replace(/\s/g, '');
  if (t === '') return null;
  const normal = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  const n = Number(normal);
  return isFinite(n) ? n : null;
}
