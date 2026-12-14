import { useQuery } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import Link from '@/lib/link';
import { FaRupeeSign } from 'react-icons/fa';
import { FiBriefcase, FiUser } from 'react-icons/fi';
import { useAuth } from '@/context/AuthContext';
import { usePathname, useSearchParams } from '@/lib/navigation';
import { useEmployeeSelf } from '@/hooks/useEmployees';
import { useEmployeeSelfSalariesByEmployee } from '@/hooks/useSalaries';
import { getEmployeeSelfEmployment } from '@/utils/firebaseUtils';
import { EMPLOYMENT_FIELDS, PERSONAL_FIELDS, fieldCompletion, salaryCompletion, type Completion, type Missing } from '@/utils/completion';

export const barTone = (pct: number) => (pct >= 80 ? 'bg-green-600' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500');
export const textTone = (pct: number) => (pct >= 80 ? 'text-green-600' : pct >= 50 ? 'text-amber-600' : 'text-red-600');

/** Section colours, same as their buttons app-wide (Salary purple, Employment blue/primary, Personal teal). */
export const SECTION_TONE = {
  personal: { text: 'text-teal-600', bg: 'bg-teal-600' },
  employment: { text: 'text-blue-600', bg: 'bg-blue-600' },
  salary: { text: 'text-purple-600', bg: 'bg-purple-600' },
} as const;

/** `tone` overrides the red/amber/green status colour with a section colour. */
export function Bar({ pct, label, className = '', tone }: { pct: number; label: string; className?: string; tone?: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className={`h-1.5 rounded-full bg-gray-100 overflow-hidden ${className}`}>
      <div className={`h-full rounded-full ${tone || barTone(pct)}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export type Section = 'personal' | 'employment' | 'salary';

/** Edit page for a gap, with ?focus=<field> so the form jumps to it. */
export function missingHref(section: Section, key: string, jobId?: string) {
  if (section === 'salary') {
    const [year, month] = key.split('-');
    return `/salaries/add?from=employee&year=${year}&month=${month}&focus=month`;
  }
  const base = section === 'personal' ? '/employee/profile/edit' : jobId ? `/employments/${jobId}/edit` : '/employments/add';
  return `${base}?focus=${encodeURIComponent(key)}`;
}

/** "Missing: A, B, C" as links; the rest sit in a native +n dropdown. Without a link builder it's plain text. */
export function MissingLinks({ c, link, className = '' }: { c: Completion; link?: (m: Missing) => string; className?: string }) {
  if (!c.total) return <span className={`text-xs text-gray-500 ${className}`}>Nothing to track yet</span>;
  if (!c.missing.length) return <span className={`text-xs text-green-600 ${className}`}>All done</span>;
  const item = (m: Missing) =>
    link ? <Link key={m.key} href={link(m)} className="text-blue-600 hover:underline whitespace-nowrap">{m.label}</Link> : <span key={m.key} className="whitespace-nowrap">{m.label}</span>;
  const rest = c.missing.slice(3);
  return (
    <span className={`text-xs text-gray-500 inline-flex flex-wrap items-center gap-x-1.5 ${className}`}>
      Missing:
      {c.missing.slice(0, 3).map(item)}
      {rest.length > 0 && (
        <details className="relative">
          <summary className="cursor-pointer list-none text-blue-600 hover:underline">+{rest.length}</summary>
          <div className="absolute right-0 z-20 mt-1 w-48 max-h-64 overflow-auto bg-white border border-gray-200 rounded-lg shadow-lg p-2 flex flex-col gap-1">
            {rest.map(item)}
          </div>
        </details>
      )}
    </span>
  );
}

/** On edit pages, ?focus=<field> scrolls to and focuses that input once the form has rendered. */
function useFocusParam() {
  const focus = useSearchParams()?.get('focus');
  useEffect(() => {
    if (!focus) return;
    const k = CSS.escape(focus);
    const safe = CSS.escape(focus.replace(/[^a-zA-Z0-9_-]/g, '-'));
    const find = () => document.querySelector<HTMLElement>(
      [`[name="${k}"]`, `#hidden-${safe}`, `[name^="${k}"]`, `[id^="hidden-${safe}"]`].find((sel) => document.querySelector(sel)) || ':not(*)');
    let tries = 0;
    let undo: (() => void) | undefined;
    // ponytail: polls up to 8s for async-loaded forms; fine for one field lookup.
    const timer = setInterval(() => {
      const el = find();
      if (!el && ++tries < 40) return;
      clearInterval(timer);
      if (!el) return;
      const box = (el.closest('div') as HTMLElement) || el;
      box.scrollIntoView({ block: 'center' });
      if ((el as HTMLInputElement).type !== 'date') el.focus({ preventScroll: true });
      box.classList.add('ring-2', 'ring-amber-400', 'rounded-lg');
      undo = () => box.classList.remove('ring-2', 'ring-amber-400', 'rounded-lg');
      el.addEventListener('blur', undo, { once: true });
    }, 200);
    return () => { clearInterval(timer); undo?.(); };
  }, [focus]);
}

const sectionFor = (path: string): Section | null =>
  path.startsWith('/employee/profile') ? 'personal'
    : path.startsWith('/employee/employment') || path.startsWith('/employments') ? 'employment'
      : path.startsWith('/employee/my-salary') || path.startsWith('/salaries') ? 'salary'
        : null;

const META: Record<Section, { label: string; icon: ReactNode; unit: string }> = {
  personal: { label: 'Profile', icon: <FiUser />, unit: 'fields' },
  employment: { label: 'Employment', icon: <FiBriefcase />, unit: 'fields' },
  salary: { label: 'Salary', icon: <FaRupeeSign />, unit: 'months' },
};

/** Breadcrumb-row meter for the logged-in employee's section of the current page. */
export default function CompletionMeter() {
  const { currentUserData, isEmployeeExited } = useAuth();
  const section = sectionFor(usePathname());
  useFocusParam();
  const id = currentUserData?.userType === 'employee' && section ? currentUserData.id : '';
  const employee = useEmployeeSelf(section === 'personal' ? id : '');
  const employments = useQuery({
    queryKey: ['employments', 'self', id], // under 'employments' so writes mark it stale
    queryFn: () => getEmployeeSelfEmployment(id),
    enabled: !!id && section !== 'personal',
  });
  const salaries = useEmployeeSelfSalariesByEmployee(section === 'salary' ? id : '');

  if (!id || !section) return null;
  const emps: any[] = employments.data || [];
  const job = emps.find((e) => !e.endDate) || emps[0];
  const c =
    section === 'personal' ? (employee.data ? fieldCompletion(employee.data, PERSONAL_FIELDS) : null)
      : section === 'employment' ? (employments.data ? fieldCompletion(job, EMPLOYMENT_FIELDS) : null)
        : employments.data && salaries.data ? salaryCompletion(emps, salaries.data as any[]) : null;
  if (!c) return null;

  const { label, icon, unit } = META[section];
  const tone = SECTION_TONE[section];
  return (
    <div className="ml-auto flex items-center gap-2 text-sm min-w-0">
      <span className={`inline-flex items-center gap-1.5 font-medium shrink-0 ${tone.text}`}>{icon}{label}</span>
      <Bar pct={c.pct} label={`${label} completion`} tone={tone.bg} className="w-24 md:w-32 shrink-0" />
      <b className={`shrink-0 ${tone.text}`}>{c.pct}%</b>
      <span className="text-xs text-gray-500 shrink-0 hidden sm:inline">{c.done}/{c.total} {unit} ·</span>
      <MissingLinks c={c} className="hidden sm:inline-flex" link={isEmployeeExited ? undefined : (m) => missingHref(section, m.key, job?.id)} />
    </div>
  );
}
