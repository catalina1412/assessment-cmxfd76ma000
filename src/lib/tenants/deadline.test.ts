import { describe, it, expect } from 'vitest';
import { getDeadlineInstant } from './deadline';

const tenant = (countryCode: string, customTimezone: string | null = null) => ({ countryCode, customTimezone });
const iso = (deadline: string, countryCode: string, custom: string | null = null) =>
  getDeadlineInstant(deadline, tenant(countryCode, custom)).toISOString();

describe('getDeadlineInstant', () => {
  it('reproduces the reported incident cases with the correct local time', () => {
    expect(iso('2026-03-03T23:59:00', 'MX')).toBe('2026-03-04T05:59:00.000Z');
    expect(iso('2026-03-04T23:59:00', 'CL')).toBe('2026-03-05T02:59:00.000Z');
    expect(iso('2026-02-28T23:59:00', 'GB')).toBe('2026-02-28T23:59:00.000Z');
  });

  it('follows daylight saving time instead of a fixed offset', () => {
    expect(iso('2026-07-15T23:59:00', 'CL')).toBe('2026-07-16T03:59:00.000Z');
    expect(iso('2026-07-15T23:59:00', 'GB')).toBe('2026-07-15T22:59:00.000Z');
  });

  it('takes the later instant when the local hour happens twice', () => {
    // Chile atrasa el reloj de 24:00 a 23:00 el 4 de abril de 2026.
    expect(iso('2026-04-04T23:59:00', 'CL')).toBe('2026-04-05T03:59:00.000Z');
  });

  it('moves forward when the local hour does not exist', () => {
    // Londres salta de 01:00 a 02:00 el 29 de marzo de 2026.
    expect(iso('2026-03-29T01:30:00', 'GB')).toBe('2026-03-29T01:30:00.000Z');
  });

  it('prefers the organization timezone over the country default', () => {
    expect(iso('2026-03-03T23:59:00', 'MX', 'America/Tijuana')).toBe('2026-03-04T07:59:00.000Z');
  });

  it('falls back to the country timezone when the custom one is invalid', () => {
    expect(iso('2026-03-03T23:59:00', 'MX', 'Mexico/Queretaro-mal')).toBe('2026-03-04T05:59:00.000Z');
  });

  it('respects deadlines that already include an offset', () => {
    expect(iso('2026-03-03T23:59:00-06:00', 'CL')).toBe('2026-03-04T05:59:00.000Z');
  });
});
