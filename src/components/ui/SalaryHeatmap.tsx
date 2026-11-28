import { useEffect, useMemo, useRef } from 'react';
import { MONTH_SHORT_NAMES, salaryMonthStatus, type MonthStatus } from '@/utils/missingSalaryUtils';
import type { Employment, Salary } from '@/types';

const CELL: Record<MonthStatus, string> = {
  paid: 'bg-green-500 hover:bg-green-600',
  missing: 'bg-red-400 hover:bg-red-500',
  pending: 'bg-amber-300',
  none: 'bg-gray-100',
};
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
  const scroller = useRef<HTMLDivElement>(null);
  const { years, status } = useMemo(() => salaryMonthStatus(employments, salaries), [employments, salaries]);
  const salaryId = useMemo(() => new Map(salaries.map((s) => [`${s.year}-${s.month}`, s.id])), [salaries]);

  // Latest year (current or last employment year) sits at the right; show it first.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [years.length]);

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

      <div ref={scroller} className="flex gap-3 overflow-x-auto snap-x pb-2">
        {years.map((year) => {
          const months = MONTH_SHORT_NAMES.map((name, i) => ({ name, m: i + 1, s: status.get(`${year}-${i + 1}`) || 'none' }));
          const paid = months.filter((x) => x.s === 'paid').length;
          const missing = months.filter((x) => x.s === 'missing').length;
          return (
            <div key={year} className="snap-end shrink-0 rounded-md border border-gray-200 p-3">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-sm font-semibold text-gray-900">{year}</span>
                <span className="text-xs text-gray-500">
                  {paid} added{missing ? <span className="text-red-600"> · {missing} missing</span> : null}
                </span>
              </div>
              <div className="grid grid-cols-12 gap-1">
                {months.map(({ name, m, s }) => {
                  const title = `${name} ${year}: ${LABEL[s]}`;
                  const cell = `block w-5 h-5 rounded-sm ${CELL[s]}`;
                  const href =
                    s === 'paid' ? `/salaries/${salaryId.get(`${year}-${m}`)}?employeeId=${employeeId}` : s === 'missing' ? addHref : '';
                  return (
                    <div key={m} className="flex flex-col items-center gap-0.5">
                      {href ? <a href={href} title={title} aria-label={title} className={cell} /> : <span title={title} className={cell} />}
                      <span className="text-[10px] text-gray-400">{name[0]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
