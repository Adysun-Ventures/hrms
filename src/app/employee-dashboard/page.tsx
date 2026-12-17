import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from '@/lib/navigation';
import { useAuth, withoutSecrets } from '@/context/AuthContext';
import { FaRupeeSign } from 'react-icons/fa';
import { FiBriefcase, FiEdit, FiEye, FiInfo, FiPieChart, FiUser, FiUserMinus } from 'react-icons/fi';
import { Toaster } from 'react-hot-toast';
import EmployeeLayout from '@/components/layout/EmployeeLayout';
import { getEmployeeSelf, getEmployeeSelfEmployment } from '@/utils/firebaseUtils';
import { Employee, Employment } from '@/types';
import { toTitleCase } from '@/utils/stringUtils';
import { formatDateToDayMonYear } from '@/utils/documentUtils';
import { useEmployeeSelfSalariesByEmployee } from '@/hooks/useSalaries';
import Link from '@/lib/link';
import SalaryHeatmap from '@/components/ui/SalaryHeatmap';
import { Bar, MissingLinks, SECTION_TONE, missingHref, textTone, type Section } from '@/components/ui/CompletionMeter';
import { EMPLOYMENT_FIELDS, PERSONAL_FIELDS, fieldCompletion, salaryCompletion, type Completion, type Missing } from '@/utils/completion';
import { toastError } from '@/lib/errorCode';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const monthLabel = (m: number, y: number) =>
  m >= 1 && m <= 12 ? new Date(y, m - 1).toLocaleString('en-IN', { month: 'short', year: 'numeric' }) : String(y || '-');

function Card({ title, icon, viewHref, editHref, editLabel = 'Edit', rows, empty }: {
  title: string; icon: ReactNode; viewHref: string; editHref?: string; editLabel?: string; rows: [string, ReactNode][]; empty: string;
}) {
  return (
    <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-semibold text-gray-800 inline-flex items-center gap-2"><span className="text-gray-500">{icon}</span>{title}</h2>
        <div className="flex gap-2">
          <Link href={viewHref} className="inline-flex items-center gap-1 px-3 py-1 text-sm rounded-full border border-gray-300 text-gray-700 hover:bg-gray-50">
            <FiEye className="text-blue-600" /> View
          </Link>
          {editHref && (
            <Link href={editHref} className="inline-flex items-center gap-1 px-3 py-1 text-sm rounded-full border border-gray-300 text-gray-700 hover:bg-gray-50">
              <FiEdit className="text-orange-600" /> {editLabel}
            </Link>
          )}
        </div>
      </div>
      <dl className="divide-y divide-gray-100">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 py-1.5 text-sm">
            <dt className="text-gray-500 shrink-0">{k}</dt>
            <dd className="text-gray-900 font-medium truncate min-w-0 text-right">{v || empty}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function CompletionCard({ items, loading }: { items: { section: Section; label: string; icon: ReactNode; c: Completion; link?: (m: Missing) => string; unit: string }[]; loading: boolean }) {
  const overall = Math.round(items.reduce((s, i) => s + i.c.pct, 0) / items.length);
  const todo = ({ label, unit, c }: (typeof items)[number]) => {
    const n = c.missing.length;
    if (unit === 'months') return `Add salary for ${n} month${n > 1 ? 's' : ''}`;
    return n === 1 ? `Add your ${c.missing[0].label} (${label})` : `Fill ${n} ${label.toLowerCase()} details`;
  };
  // Weakest section first.
  const blockers = items.filter((i) => i.c.missing.length).sort((a, b) => a.c.pct - b.c.pct);
  return (
    <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-semibold text-gray-800 inline-flex items-center gap-2"><span className="text-gray-500"><FiPieChart /></span>Completion</h2>
        <span className={`text-lg font-bold ${textTone(overall)}`}>{loading ? '…' : `${overall}%`}</span>
      </div>
      <Bar pct={loading ? 0 : overall} label="Overall completion" />
      {!loading && (blockers.length ? (
        <ul className="mt-2 space-y-1 text-xs text-gray-700">
          {blockers.map((b) => (
            <li key={b.label} className="flex items-start gap-2">
              <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${SECTION_TONE[b.section].bg}`} />
              {/* Jumps to the first gap: earliest missing month / first empty field. */}
              {b.link
                ? <Link href={b.link(b.c.missing[0])} className="text-blue-600 hover:underline">{todo(b)}</Link>
                : <span>{todo(b)}</span>}
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-xs text-green-600">Everything is complete</p>)}
      <ul className="mt-3 pt-3 border-t border-gray-100 space-y-2.5">
        {items.map(({ section, label, icon, c, link, unit }) => {
          const tone = SECTION_TONE[section];
          return (
            <li key={label} className="text-sm">
              <div className="flex items-center justify-between mb-1">
                <span className={`inline-flex items-center gap-1.5 font-medium ${tone.text}`}>{icon}{label}</span>
                <span className="text-gray-500 text-xs">{c.done}/{c.total} {unit} · <b className={tone.text}>{c.pct}%</b></span>
              </div>
              <Bar pct={c.pct} label={`${label} completion`} tone={tone.bg} />
              {!loading && <MissingLinks c={c} link={link} className="mt-0.5" />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Action({ href, icon, label, tone }: { href: string; icon: ReactNode; label: string; tone: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-full border ${label.startsWith('Add') ? 'border-green-600 bg-green-600 text-white hover:bg-green-700' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}`}>
      <span className={label.startsWith('Add') ? '' : tone}>{icon}</span>
      {label}
    </Link>
  );
}

export default function EmployeeDashboardPage() {
  const { currentUserData, isEmployeeExited } = useAuth();
  const router = useRouter();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [employments, setEmployments] = useState<Employment[]>([]);
  const [loading, setLoading] = useState(true);
  const { data: salaries, isLoading: salariesLoading } = useEmployeeSelfSalariesByEmployee(currentUserData?.id || '');

  useEffect(() => {
    if (currentUserData?.userType !== 'employee') {
      router.push(currentUserData?.userType === 'admin' ? '/dashboard' : '/login');
      return;
    }

    (async () => {
      try {
        const [emp, emps] = await Promise.all([
          getEmployeeSelf(currentUserData.id),
          getEmployeeSelfEmployment(currentUserData.id),
        ]);
        setEmployee(emp);
        setEmployments(emps);
        // Other employee pages read this.
        localStorage.setItem('fullEmployeeData', JSON.stringify(withoutSecrets(emp)));
      } catch (error) {
        console.error('Error fetching employee data:', error);
        toastError('ME-DASH-LOAD', error, 'Failed to load employee data');
      } finally {
        setLoading(false);
      }
    })();
  }, [currentUserData, router]);

  if (!currentUserData || currentUserData.userType !== 'employee') return null;

  const job: any = employments.find((e) => !e.endDate) || employments[0];
  const jobId: string | undefined = job?.id;
  const resigned = !!job?.isResignation;
  const ctc = Number(job?.joiningCtc ?? job?.joiningCTC) || 0;

  const salaryList: any[] = salaries || [];
  const inHand = (s: any) => Number(s?.netSalary ?? s?.inhandSalary ?? 0) || 0;
  const totalInHand = salaryList.reduce((sum, s) => sum + inHand(s), 0);
  const recent = [...salaryList]
    .sort((a, b) => (Number(b.year) - Number(a.year)) || (Number(b.month) - Number(a.month)))
    .slice(0, 5);

  const status = isEmployeeExited
    ? { value: 'Exited', tone: 'text-gray-600' }
    : resigned
      ? { value: 'Resigned', tone: 'text-red-600' }
      : { value: 'Working', tone: 'text-green-600' };
  const lwd = job?.lastWorkingDate || job?.resignationDate;
  const dash = loading ? '…' : '-';

  const profileRows: [string, ReactNode][] = [
    ['Name', employee?.name],
    ['Email', employee?.email],
    ['Phone', employee?.phone],
    ['Date of Birth', employee?.dateOfBirth && formatDateToDayMonYear(employee.dateOfBirth)],
    ['Aadhar Card', (employee as any)?.aadharCard],
  ];

  const employmentRows: [string, ReactNode][] = [
    ['Employee ID', job?.employmentId || employee?.employeeId],
    ['Designation', toTitleCase(job?.jobTitle || job?.designation || '')],
    ['Joining Date', job?.joiningDate && formatDateToDayMonYear(job.joiningDate)],
    ['Joining CTC', ctc ? inr(ctc) : ''],
    resigned
      ? ['Last Working Day', lwd && formatDateToDayMonYear(lwd)]
      : ['Status', loading ? '' : <span className={status.tone}>{status.value}</span>],
  ];

  const salaryRows: [string, ReactNode][] = [
    ['Total In Hand', inr(totalInHand)],
    ['Records', String(salaryList.length)],
    ...recent.slice(0, 3).map((s): [string, ReactNode] => [monthLabel(Number(s.month), Number(s.year)), inr(inHand(s))]),
  ];

  const editable = !isEmployeeExited;
  const linkTo = (section: Section) => (editable ? (m: Missing) => missingHref(section, m.key, jobId) : undefined);
  const completion = [
    { section: 'personal' as const, label: 'Personal', icon: <FiUser />, unit: 'fields', c: fieldCompletion(employee, PERSONAL_FIELDS), link: linkTo('personal') },
    { section: 'employment' as const, label: 'Employment', icon: <FiBriefcase />, unit: 'fields', c: fieldCompletion(job, EMPLOYMENT_FIELDS), link: linkTo('employment') },
    { section: 'salary' as const, label: 'Salary', icon: <FaRupeeSign />, unit: 'months', c: salaryCompletion(employments, salaryList), link: linkTo('salary') },
  ];
  // Card buttons cover view/edit; these are the extra tasks.
  const actions = [
    editable && { href: '/salaries/add?from=employee', icon: <FaRupeeSign />, label: 'Add Salary', tone: 'text-green-600' },
    // No employment record yet → resignation lives on it, so add one first.
    editable && {
      href: jobId ? `/employments/${jobId}/edit#resignation` : '/employments/add', icon: <FiUserMinus />,
      label: resigned ? 'Update Resignation' : 'Mark Resignation', tone: 'text-red-600',
    },
    { href: '/employee/company-information', icon: <FiInfo />, label: 'Company Info', tone: 'text-slate-600' },
  ].filter(Boolean) as { href: string; icon: ReactNode; label: string; tone: string }[];

  return (
    <EmployeeLayout showBreadcrumb={false}>
      <Toaster position="top-center" />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800">Hi, {employee?.name?.split(' ')[0] || currentUserData.name || 'there'}</h1>
          <p className="text-sm text-gray-600">
            {[toTitleCase(job?.jobTitle || job?.designation || '') || 'Employee', job?.employmentId || employee?.employeeId].filter(Boolean).join(' · ')}
            {resigned && lwd && <span className="text-red-600"> · Last working day {formatDateToDayMonYear(lwd)}</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.map((a) => <Action key={a.label} {...a} />)}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Card title="Personal" icon={<FiUser />} viewHref="/employee/profile" editHref={editable ? '/employee/profile/edit' : undefined} rows={profileRows} empty={dash} />
        <Card
          title="Employment"
          icon={<FiBriefcase />}
          viewHref={jobId ? `/employments/${jobId}` : '/employee/employment'}
          editHref={editable ? (jobId ? `/employments/${jobId}/edit` : '/employments/add') : undefined}
          rows={employmentRows}
          empty={dash}
        />
        <Card
          title="Salary"
          icon={<FaRupeeSign />}
          viewHref="/employee/my-salary"
          editHref={editable ? (recent[0] ? `/salaries/${recent[0].id}/edit?from=employee` : '/salaries/add?from=employee') : undefined}
          editLabel={recent[0] ? 'Edit Latest' : 'Add'}
          rows={salariesLoading ? [['Loading…', '']] : salaryRows}
          empty={dash}
        />
        <CompletionCard items={completion} loading={loading || salariesLoading} />
      </div>

      {employee && (
        <div className="mt-3 bg-white rounded-lg shadow-sm p-4">
          <SalaryHeatmap
            employeeId={employee.id}
            employments={employments}
            salaries={salaryList}
            addHref={editable ? '/salaries/add?from=employee' : undefined}
          />
        </div>
      )}

    </EmployeeLayout>
  );
}
