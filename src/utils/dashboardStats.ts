import type { Employee, Employment } from '@/types';
import { parseIsoDateParts } from '@/utils/salaryPeriodUtils';

const DAY = 86_400_000;

export type UpcomingEvent = {
  kind: 'Birthday' | 'Anniversary' | 'Increment' | 'Last day';
  name: string;
  employeeId: string;
  date: Date;
  inDays: number;
  note?: string;
};

export type DataGap = { label: string; names: string[] };

const toDate = (v: unknown): Date | null => {
  const p = parseIsoDateParts(v);
  return p ? new Date(p.year, p.month - 1, p.day) : null;
};

const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Next occurrence (today or later) of a yearly date such as a birthday. */
const nextYearly = (d: Date, today: Date) => {
  const next = new Date(today.getFullYear(), d.getMonth(), d.getDate());
  if (next < today) next.setFullYear(today.getFullYear() + 1);
  return next;
};

const tally = (values: string[]) =>
  Object.entries(
    values.reduce<Record<string, number>>((acc, v) => {
      acc[v] = (acc[v] || 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

/** Everything the admin home shows, derived from the cached employees + employments lists (no extra reads). */
export function computeDashboardStats(employees: Employee[], employments: Employment[], now = new Date(), windowDays = 30) {
  const today = startOf(now);
  const until = (d: Date) => Math.round((startOf(d).getTime() - today.getTime()) / DAY);

  const byEmployee = new Map<string, Employment[]>();
  for (const e of employments) {
    if (!e.employeeId) continue;
    byEmployee.set(e.employeeId, [...(byEmployee.get(e.employeeId) || []), e]);
  }
  const startMs = (e: Employment) => toDate(e.joiningDate || e.startDate)?.getTime() ?? 0;
  const latestOf = (id: string) => [...(byEmployee.get(id) || [])].sort((a, b) => startMs(b) - startMs(a))[0];
  const firstOf = (id: string) => [...(byEmployee.get(id) || [])].sort((a, b) => startMs(a) - startMs(b))[0];

  const rows = employees.map((emp) => ({ emp, job: latestOf(emp.id), first: firstOf(emp.id) }));
  const isWorking = (r: (typeof rows)[number]) => r.emp.status === 'active' && r.job?.isResignation !== true;
  const working = rows.filter(isWorking);

  const outcome = (r: (typeof rows)[number]): string | null =>
    r.job?.isResignation ? (r.job.employeeStatus === 'terminated' ? 'Terminated' : r.job.employeeStatus === 'exited' ? 'Exited' : 'Resigned') : null;

  const events: UpcomingEvent[] = [];
  const push = (e: Omit<UpcomingEvent, 'inDays'>) => {
    const inDays = until(e.date);
    if (inDays >= 0 && inDays <= windowDays) events.push({ ...e, inDays });
  };
  for (const r of working) {
    const base = { name: r.emp.name, employeeId: r.emp.id };
    const dob = toDate(r.emp.dateOfBirth);
    if (dob) push({ ...base, kind: 'Birthday', date: nextYearly(dob, today) });
    const joined = toDate(r.first?.joiningDate || r.first?.startDate);
    if (joined) {
      const next = nextYearly(joined, today);
      const years = next.getFullYear() - joined.getFullYear();
      if (years > 0) push({ ...base, kind: 'Anniversary', date: next, note: `${years} yr${years > 1 ? 's' : ''}` });
    }
    const inc = toDate(r.job?.incrementDate);
    if (inc) push({ ...base, kind: 'Increment', date: inc });
  }
  for (const r of rows) {
    const lwd = toDate(r.emp.lastWorkingDay || (r.job?.isResignation ? r.job?.endDate : undefined));
    if (lwd) push({ name: r.emp.name, employeeId: r.emp.id, kind: 'Last day', date: lwd });
  }
  events.sort((a, b) => a.inDays - b.inDays);

  const recentJoiners = working
    .map((r) => ({ name: r.emp.name, employeeId: r.emp.id, date: toDate(r.job?.joiningDate || r.job?.startDate), role: r.job?.jobTitle || r.job?.designation || '' }))
    .filter((j): j is typeof j & { date: Date } => !!j.date && -until(j.date) <= 90 && until(j.date) <= 0)
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  const gap = (label: string, missing: (r: (typeof rows)[number]) => boolean): DataGap => ({
    label,
    names: working.filter(missing).map((r) => r.emp.name),
  });
  const dataGaps = [
    gap('No employment record', (r) => !r.job),
    gap('PAN missing', (r) => !(r.emp.panCard || r.emp.panNumber || r.job?.panNumber)),
    gap('Bank account missing', (r) => !(r.job?.accountNo || r.emp.accountNo)),
    gap('Date of birth missing', (r) => !r.emp.dateOfBirth),
    gap('Email missing', (r) => !r.emp.email),
  ].filter((g) => g.names.length > 0);

  return {
    total: employees.length,
    active: rows.filter((r) => r.emp.status === 'active').length,
    working: working.length,
    exits: tally(rows.map(outcome).filter((o): o is string => !!o)),
    internal: working.filter((r) => r.emp.employeeType !== 'external').length,
    external: working.filter((r) => r.emp.employeeType === 'external').length,
    byDepartment: tally(working.map((r) => String(r.job?.department || r.emp.department || 'Unassigned').trim() || 'Unassigned')),
    byLocation: tally(working.map((r) => String(r.job?.location || 'Unassigned').trim() || 'Unassigned')),
    byContract: tally(working.map((r) => r.job?.contractType || 'Unassigned')),
    events,
    recentJoiners,
    dataGaps,
  };
}

/** Payroll month the dashboard tracks: last calendar month (salaries are entered after month end). */
export function payrollMonths(now = new Date()) {
  const cur = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prev = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  return [cur, prev].map((d) => ({ year: d.getFullYear(), month: d.getMonth() + 1 }));
}
