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
  { city: 'Madrid', countryCode: 'ES', deadlineUtc: '2026-03-05T22:59:00Z' },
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
