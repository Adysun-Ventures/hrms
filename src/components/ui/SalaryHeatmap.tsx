import { useMemo } from 'react';
import { MONTH_SHORT_NAMES, salaryMonthStatus, type MonthStatus } from '@/utils/missingSalaryUtils';
import type { Employment, Salary } from '@/types';

const CELL: Record<MonthStatus, string> = {
  paid: 'bg-green-500 hover:bg-green-600 text-white',
  missing: 'bg-red-500 hover:bg-red-600 text-white',
  pending: 'bg-amber-300 text-amber-900',
  none: 'bg-gray-100',
};
const SHORT: Record<MonthStatus, string> = { paid: 'Added', missing: 'Missing', pending: 'Due', none: '' };
const LABEL: Record<MonthStatus, string> = {
  paid: 'Salary added',
  missing: 'Salary missing',
  pending: 'Current month',
  none: 'Not employed',
};

interface Props {
  employeeId: string;
  employments: Employment[];
  salaries: Salary[];
  /** Where a missing month links to; omit to make missing months non-clickable. */
  addHref?: string;
}

export default function SalaryHeatmap({ employeeId, employments, salaries, addHref }: Props) {
  const { years, status } = useMemo(() => salaryMonthStatus(employments, salaries), [employments, salaries]);
  const salaryId = useMemo(() => new Map(salaries.map((s) => [`${s.year}-${s.month}`, s.id])), [salaries]);

  if (!years.length) return null;

  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="text-lg font-semibold text-gray-800">Salary History</h2>
        <div className="flex items-center gap-3 text-xs text-gray-500">
          {(Object.keys(CELL) as MonthStatus[]).map((s) => (
            <span key={s} className="inline-flex items-center gap-1">
              <span className={`w-3 h-3 rounded-sm ${CELL[s]}`} /> {LABEL[s]}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1">
        <span />
        <div className="grid grid-cols-12 gap-1">
          {MONTH_SHORT_NAMES.map((name) => (
            <span key={name} className="text-center text-xs text-gray-500">{name}</span>
          ))}
        </div>
        <span />
        {[...years].reverse().map((year) => {
          const months = MONTH_SHORT_NAMES.map((name, i) => ({ name, m: i + 1, s: status.get(`${year}-${i + 1}`) || 'none' }));
          const paid = months.filter((x) => x.s === 'paid').length;
          const missing = months.filter((x) => x.s === 'missing').length;
          return (
            <div key={year} className="contents">
              <span className="text-sm font-semibold text-gray-900">{year}</span>
              <div className="grid grid-cols-12 gap-1">
                {months.map(({ name, m, s }) => {
                  const title = `${name} ${year}: ${LABEL[s]}`;
                  const cell = `flex items-center justify-center w-full h-6 rounded-sm text-[11px] font-medium ${CELL[s]}`;
                  const href =
                    s === 'paid' ? `/salaries/${salaryId.get(`${year}-${m}`)}?employeeId=${employeeId}` : s === 'missing' ? addHref : '';
                  return href ? (
                    <a key={m} href={href} title={title} aria-label={title} className={cell}>{SHORT[s]}</a>
                  ) : (
                    <span key={m} title={title} className={cell}>{SHORT[s]}</span>
                  );
                })}
              </div>
              <span className="text-xs text-gray-500">
                {paid} added{missing ? <span className="text-red-600"> · {missing} missing</span> : null}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
