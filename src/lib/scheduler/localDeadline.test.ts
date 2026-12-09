import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '../db/prisma';
import { evaluateDueCycles } from './cycleEvaluator';
import { validateAndCreateSubmission } from '../submissions/submissionGuard';
import { buildCycleSummary } from '../dashboard/cycleSummary';

// Plazo "5 de marzo 23:59" local, expresado en UTC para cada ciudad.
const CASES = [
  { city: 'Bogota', countryCode: 'CO', deadlineUtc: '2026-03-06T04:59:00Z' },
  { city: 'Lima', countryCode: 'PE', deadlineUtc: '2026-03-06T04:59:00Z' },
  { city: 'Buenos Aires', countryCode: 'AR', deadlineUtc: '2026-03-06T02:59:00Z' },
];

const submit = (at: Date) =>
  validateAndCreateSubmission({ cycleId: 'c', employeeId: 'e', evaluatorId: 'm', answers: { score: 1 } }, at);

describe.each(CASES)('local deadline in $city', ({ city, countryCode, deadlineUtc }) => {
  const deadline = new Date(deadlineUtc).getTime();
  const oneMinuteBefore = new Date(deadline - 60_000);

  beforeEach(async () => {
    prisma.$reset();
    await prisma.tenant.create({ data: { id: 't', name: city, countryCode, customTimezone: null } });
    await prisma.evaluationCycle.create({
      data: { id: 'c', tenantId: 't', title: city, status: 'OPEN', deadlineLocal: '2026-03-05T23:59:00' },
    });
  });

  it('stays open, accepts submissions and shows time left one minute before', async () => {
    expect(await evaluateDueCycles(oneMinuteBefore)).toHaveLength(0);
    await expect(submit(oneMinuteBefore)).resolves.toBeDefined();
    expect((await buildCycleSummary('c', oneMinuteBefore)).remainingHours).toBe(1);
  });

  it('rejects submissions and closes at the local deadline', async () => {
    const atDeadline = new Date(deadline);
    expect((await buildCycleSummary('c', atDeadline)).remainingHours).toBe(0);
    await expect(submit(atDeadline)).rejects.toThrow('CYCLE_EXPIRED');
    expect(await evaluateDueCycles(atDeadline)).toHaveLength(1);
  });
});

// Espana queda fuera del parche: mantiene el cierre anterior (23:59 UTC, 00:59 en Madrid).
describe('Spain, excluded from the fix', () => {
  beforeEach(async () => {
    prisma.$reset();
    await prisma.tenant.create({ data: { id: 't', name: 'Madrid', countryCode: 'ES', customTimezone: null } });
    await prisma.evaluationCycle.create({
      data: { id: 'c', tenantId: 't', title: 'Madrid', status: 'OPEN', deadlineLocal: '2026-03-05T23:59:00' },
    });
  });

  it('still accepts submissions after 23:59 in Madrid', async () => {
    const madrid0030 = new Date('2026-03-05T23:30:00Z');
    expect(await evaluateDueCycles(madrid0030)).toHaveLength(0);
    await expect(submit(madrid0030)).resolves.toBeDefined();
  });

  it('closes at 23:59 UTC, as before', async () => {
    const previousDeadline = new Date('2026-03-05T23:59:00Z');
    await expect(submit(previousDeadline)).rejects.toThrow('CYCLE_EXPIRED');
    expect(await evaluateDueCycles(previousDeadline)).toHaveLength(1);
  });
});
