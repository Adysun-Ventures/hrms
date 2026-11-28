import { describe, expect, it } from 'vitest';
import { computeDashboardStats, payrollMonths } from '@/utils/dashboardStats';

const emp = (id: string, extra: Record<string, unknown> = {}) =>
  ({ id, name: id, status: 'active', email: `${id}@x.in`, panCard: 'P', dateOfBirth: '1990-01-01', ...extra }) as any;
const job = (employeeId: string, extra: Record<string, unknown> = {}) =>
  ({ id: `j-${employeeId}`, employeeId, accountNo: '1', department: 'Eng', location: 'Pune', contractType: 'full-time', ...extra }) as any;

describe('computeDashboardStats', () => {
  const now = new Date(2026, 10, 28); // 28 Nov 2026
  const s = computeDashboardStats(
    [
      emp('a', { dateOfBirth: '1992-12-05' }),
      emp('b', { email: '' }),
      emp('c'),
      emp('d', { status: 'inactive' }),
    ],
    [
      job('a', { joiningDate: '2024-12-01', incrementDate: '2026-12-10' }),
      job('b', { joiningDate: '2026-10-01', department: 'Ops' }),
      job('c', { isResignation: true, employeeStatus: 'exited', endDate: '2026-12-15' }),
    ],
    now,
  );

  it('counts working vs exits from latest employment', () => {
    expect(s.total).toBe(4);
    expect(s.working).toBe(2);
    expect(s.exits).toEqual([['Exited', 1]]);
    expect(s.byDepartment).toEqual([['Eng', 1], ['Ops', 1]]);
  });

  it('lists upcoming events in date order within 30 days', () => {
    expect(s.events.map((e) => `${e.kind}:${e.employeeId}:${e.inDays}`)).toEqual([
      'Anniversary:a:3',
      'Birthday:a:7',
      'Increment:a:12',
      'Last day:c:17',
    ]);
  });

  it('flags recent joiners and data gaps among working employees', () => {
    expect(s.recentJoiners.map((j) => j.employeeId)).toEqual(['b']);
    expect(s.dataGaps).toEqual([{ label: 'Email missing', names: ['b'] }]);
  });

  it('tracks last month and the one before as payroll months', () => {
    expect(payrollMonths(new Date(2026, 0, 15))).toEqual([{ year: 2025, month: 12 }, { year: 2025, month: 11 }]);
  });
});

describe('employmentMapBy (document generators pick one employment per employee from the cached list)', async () => {
  const { employmentMapBy } = await import('@/utils/document');
  const rows = [
    { id: '1', employeeId: 'a', startDate: '2024-01-01' },
    { id: '2', employeeId: 'a', startDate: '2025-06-01' },
    { id: '3', employeeId: 'b', joiningDate: '2023-03-01' },
  ];
  it('keeps latest, earliest or first row per employee', () => {
    expect(employmentMapBy(rows, 'latest').a.id).toBe('2');
    expect(employmentMapBy(rows, 'earliest').a.id).toBe('1');
    expect(employmentMapBy(rows, 'any').a.id).toBe('1');
    expect(employmentMapBy(rows).b.id).toBe('3');
  });
});
