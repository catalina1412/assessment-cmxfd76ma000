import type { Tenant } from '../db/prisma';
import { getCountryDefaultTimezone } from './countryConfig';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Paises que siguen con el calculo anterior (plazo leido como UTC) hasta revisarlos
 * con Operaciones. Para incluir un pais en la correccion, quitarlo de esta lista.
 */
const EXCLUDED_COUNTRIES = new Set(['ES']);

type TenantZone = Pick<Tenant, 'countryCode' | 'customTimezone'>;

function isValidTimezone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** Zona de la organizacion: la propia si es valida; si no, la del pais. */
export function resolveTenantTimezone(tenant?: TenantZone): string {
  const custom = tenant?.customTimezone;
  if (custom) {
    if (isValidTimezone(custom)) return custom;
    console.warn(`Zona horaria invalida "${custom}", se usa la del pais`);
  }
  return getCountryDefaultTimezone(tenant?.countryCode ?? '');
}

/** Diferencia (ms) entre la hora de pared de una zona y UTC en un instante dado. */
function offsetAt(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(instant));
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)!.value);
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return wall - Math.floor(instant / 1000) * 1000;
}

/**
 * Convierte la fecha limite local de la organizacion al instante real en UTC.
 *
 * En un cambio de horario la misma hora local puede ocurrir dos veces o no existir.
 * En ambos casos se toma el instante mas tardio, para no cerrar antes de tiempo.
 */
export function getDeadlineInstant(deadlineLocal: string, tenant?: TenantZone): Date {
  // Una fecha que ya trae "Z" u offset es un instante exacto.
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(deadlineLocal)) {
    return new Date(deadlineLocal);
  }

  const wall = new Date(`${deadlineLocal}Z`).getTime();
  if (Number.isNaN(wall)) return new Date(NaN);

  if (EXCLUDED_COUNTRIES.has(tenant?.countryCode?.toUpperCase() ?? '')) return new Date(wall);

  const timeZone = resolveTenantTimezone(tenant);
  const candidates = [-24, 24].map((h) => wall - offsetAt(wall + h * HOUR_MS, timeZone));
  const exact = candidates.filter((c) => c + offsetAt(c, timeZone) === wall);

  return new Date(Math.max(...(exact.length ? exact : candidates)));
}
