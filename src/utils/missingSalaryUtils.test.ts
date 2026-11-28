import { describe, expect, it } from 'vitest';
import { salaryMonthStatus } from '@/utils/missingSalaryUtils';

describe('salaryMonthStatus', () => {
  const now = new Date(2026, 10, 15); // Nov 2026

  it('marks paid, missing, pending and out-of-employment months', () => {
    const { years, status } = salaryMonthStatus(
      [{ joiningDate: '2025-11-10' }],
      [{ year: 2025, month: 11 }, { year: 2026, month: 1 }],
      now
    );
    expect(years).toEqual([2025, 2026]);
    expect(status.get('2025-11')).toBe('paid');
    expect(status.get('2025-12')).toBe('missing');
    expect(status.get('2026-11')).toBe('pending');
    expect(status.get('2025-10')).toBeUndefined();
    expect(status.get('2026-12')).toBeUndefined();
  });

  it('stops at last working date for resigned employments', () => {
    const { years, status } = salaryMonthStatus(
      [{ startDate: '2023-03-01', isResignation: true, lastWorkingDate: '2024-02-20' }],
      [],
      now
    );
    expect(years).toEqual([2023, 2024]);
    expect(status.get('2024-2')).toBe('missing');
    expect(status.get('2024-3')).toBeUndefined();
  });

  it('returns no years without employments or salaries', () => {
    expect(salaryMonthStatus([], [], now).years).toEqual([]);
  });
});
