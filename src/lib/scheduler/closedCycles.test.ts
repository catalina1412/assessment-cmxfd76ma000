import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '../db/prisma';
import { evaluateDueCycles } from './cycleEvaluator';
import { validateAndCreateSubmission } from '../submissions/submissionGuard';
import { buildCycleSummary } from '../dashboard/cycleSummary';

describe('cycles closed before the patch', () => {
  beforeEach(() => {
    prisma.$reset();
  });

  // Caso del incidente: cerrado antes de tiempo, con el plazo local todavia vigente.
  it('stays closed even though the corrected local deadline has not passed', async () => {
    await prisma.tenant.create({
      data: { id: 't', name: 'Grupo Textil Bajio', countryCode: 'MX', customTimezone: null },
    });
    await prisma.evaluationCycle.create({
      data: { id: 'c', tenantId: 't', title: 'Anual', status: 'CLOSED', deadlineLocal: '2026-03-03T23:59:00' },
    });
    const beforeLocalDeadline = new Date('2026-03-04T01:00:00Z'); // 19:00 en Mexico

    await evaluateDueCycles(beforeLocalDeadline);

    expect((await prisma.evaluationCycle.findUnique({ where: { id: 'c' } }))?.status).toBe('CLOSED');
    await expect(
      validateAndCreateSubmission(
        { cycleId: 'c', employeeId: 'e', evaluatorId: 'm', answers: {} },
        beforeLocalDeadline
      )
    ).rejects.toThrow('CYCLE_EXPIRED');
    expect((await buildCycleSummary('c', beforeLocalDeadline)).remainingHours).toBe(0);
  });
});
