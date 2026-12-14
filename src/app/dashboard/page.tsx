
import { useEffect, useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { collection, count, getAggregateFromServer, getDocs, limit, orderBy, query, sum, where } from 'firebase/firestore';
import { FaRupeeSign } from 'react-icons/fa';
import { FiAlertTriangle, FiBriefcase, FiCalendar, FiFileText, FiLogIn, FiUserMinus, FiUserPlus, FiUsers } from 'react-icons/fi';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Link from '@/lib/link';
import { db } from '@/firebase/config';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from '@/lib/navigation';
import { useEmployees } from '@/hooks/useEmployees';
import { useEmployments } from '@/hooks/useEmployments';
import { queryKeys } from '@/lib/queryKeys';
import { computeDashboardStats, payrollMonths } from '@/utils/dashboardStats';
import { formatDateToDayMonYear, formatDateToDayMonYearWithTime } from '@/utils/documentUtils';
import { MONTH_SHORT_NAMES } from '@/utils/missingSalaryUtils';

const STALE = 5 * 60 * 1000;
const inr = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

/** Count + totals for one payroll month: a server-side aggregation, ~1 billed read instead of one per salary doc. */
const getPayrollMonth = async (year: number, month: number) => {
  const snap = await getAggregateFromServer(
    query(collection(db, 'salaries'), where('year', '==', year), where('month', '==', month)),
    { entries: count(), net: sum('inhandSalary'), gross: sum('totalSalary') },
  );
  return { year, month, ...snap.data() };
};

const getRecentLogins = async () => {
  const snap = await getDocs(query(collection(db, 'login_logs'), orderBy('createdAt', 'desc'), limit(6)));
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      name: String(x.userName || x.userId || '-'),
      userType: String(x.userType || ''),
      at: x.createdAt?.toDate?.() as Date | undefined,
      where: [x.city, x.deviceType].filter((v) => v && v !== '-').join(' · '),
    };
  });
};

const Panel = ({ title, icon, action, className = '', children }: { title: string; icon: ReactNode; action?: ReactNode; className?: string; children: ReactNode }) => (
  <section className={`bg-white rounded-lg border border-gray-200 shadow-sm p-4 ${className}`}>
    <div className="flex items-center justify-between mb-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-gray-500">{icon}{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

const Stat = ({ label, value, sub, icon, href, tone = 'blue' }: { label: string; value: ReactNode; sub?: ReactNode; icon: ReactNode; href?: string; tone?: 'blue' | 'green' | 'amber' | 'red' }) => {
  const tones = { blue: 'bg-blue-50 text-blue-600', green: 'bg-green-50 text-green-600', amber: 'bg-amber-50 text-amber-600', red: 'bg-red-50 text-red-600' };
  const body = (
    <div className="h-full bg-white rounded-lg border border-gray-200 shadow-sm p-4 flex items-start justify-between gap-3 hover:shadow-md">
      <div className="min-w-0">
        <p className="text-sm text-gray-500">{label}</p>
        <p className="text-2xl font-bold text-gray-800 mt-1 truncate">{value}</p>
        {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
      </div>
      <div className={`p-2 rounded-lg shrink-0 ${tones[tone]}`}>{icon}</div>
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
};

const Bars = ({ rows, total }: { rows: [string, number][]; total: number }) => (
  <ul className="space-y-2">
    {rows.slice(0, 6).map(([label, n]) => (
      <li key={label}>
        <div className="flex justify-between text-sm"><span className="truncate text-gray-700">{label}</span><span className="font-medium text-gray-800">{n}</span></div>
        <div className="h-1.5 bg-gray-100 rounded mt-1"><div className="h-1.5 bg-blue-500 rounded" style={{ width: `${total ? (n / total) * 100 : 0}%` }} /></div>
      </li>
    ))}
  </ul>
);

const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm text-gray-500 italic">{children}</p>;

const EVENT_TONE: Record<string, string> = {
  Birthday: 'bg-pink-50 text-pink-700',
  Anniversary: 'bg-violet-50 text-violet-700',
  Increment: 'bg-green-50 text-green-700',
  'Last day': 'bg-red-50 text-red-700',
};

export default function DashboardPage() {
  const { currentAdmin, currentUserData } = useAuth();
  const router = useRouter();
  const isAdmin = !!currentAdmin && currentUserData?.userType === 'admin';

  useEffect(() => {
    if (!currentUserData) router.push('/login');
    else if (currentUserData.userType === 'employee') router.push('/employee-dashboard');
    else if (currentUserData.userType !== 'admin' || !currentAdmin) router.push('/login');
  }, [currentAdmin, currentUserData, router]);

  // Same cache keys as the Employees / Employments pages, so navigating between them costs no extra reads.
  const employeesQ = useEmployees();
  const employmentsQ = useEmployments();
  const [cur, prev] = payrollMonths();
  const payrollQ = useQuery({
    queryKey: [...queryKeys.salaries.all, 'payrollSummary', cur.year, cur.month],
    queryFn: () => Promise.all([getPayrollMonth(cur.year, cur.month), getPayrollMonth(prev.year, prev.month)]),
    enabled: isAdmin,
    staleTime: STALE,
  });
  const loginsQ = useQuery({ queryKey: ['loginLogs', 'recent'], queryFn: getRecentLogins, enabled: isAdmin, staleTime: STALE });

  const stats = useMemo(
    () => computeDashboardStats(employeesQ.data || [], employmentsQ.data || []),
    [employeesQ.data, employmentsQ.data],
  );

  if (!isAdmin) return null;

  const loading = employeesQ.isLoading || employmentsQ.isLoading;
  const [payCur, payPrev] = payrollQ.data || [];
  const pending = payCur ? Math.max(stats.working - payCur.entries, 0) : 0;
  const delta = payCur && payPrev?.net ? ((payCur.net - payPrev.net) / payPrev.net) * 100 : null;
  const monthLabel = (m: { year: number; month: number }) => `${MONTH_SHORT_NAMES[m.month - 1]} ${m.year}`;
  const exitTotal = stats.exits.reduce((s, [, n]) => s + n, 0);

  const quickActions = [
    { label: 'Add Employee', href: '/employees/add', icon: <FiUserPlus /> },
    { label: 'Add Employment', href: '/employments/add', icon: <FiBriefcase /> },
    { label: 'Add Salary', href: '/salaries/add', icon: <FaRupeeSign /> },
    { label: 'Documents', href: '/dashboard/documents', icon: <FiFileText /> },
  ];

  return (
    <DashboardLayout allowedUserTypes={['admin']} showBreadcrumb={false}>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center mb-4">
        <div className="md:col-span-2">
          <h1 className="text-2xl font-bold text-gray-800">Admin Dashboard</h1>
          <p className="text-slate-600">Welcome back, {currentAdmin.name} · {formatDateToDayMonYear(new Date())}</p>
        </div>
        <div className="md:col-span-2 flex flex-wrap md:justify-end gap-2">
          {quickActions.map((a) => (
            <Link key={a.href} href={a.href} className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-full border ${a.label.startsWith('Add') ? 'border-green-600 bg-green-600 text-white hover:bg-green-700' : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
              <span className={a.label.startsWith('Add') ? '' : 'text-blue-600'}>{a.icon}</span>{a.label}
            </Link>
          ))}
        </div>
      </div>

      {employeesQ.isError || employmentsQ.isError ? (
        <div className="mb-4 p-3 rounded-md border border-red-200 bg-red-50 text-sm text-red-700">Couldn&apos;t load employee data. Refresh to retry.</div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Stat
          label="Working employees"
          value={loading ? '…' : stats.working}
          sub={loading ? '' : `${stats.total} total · ${stats.internal} internal · ${stats.external} external`}
          icon={<FiUsers size={20} />}
          href="/employees"
        />
        <Stat
          label="Exits (all time)"
          value={loading ? '…' : exitTotal}
          sub={stats.exits.map(([k, n]) => `${n} ${k.toLowerCase()}`).join(' · ') || 'None'}
          icon={<FiUserMinus size={20} />}
          tone="amber"
          href="/employments"
        />
        <Stat
          label={`Net payroll · ${monthLabel(cur)}`}
          value={payrollQ.isLoading ? '…' : payrollQ.isError ? '—' : inr(payCur?.net ?? 0)}
          sub={
            payCur ? (
              <>
                Gross {inr(payCur.gross)}
                {delta !== null && (
                  <span className={delta >= 0 ? 'text-green-600' : 'text-red-600'}> · {delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(1)}% vs {monthLabel(prev)}</span>
                )}
              </>
            ) : undefined
          }
          icon={<FaRupeeSign size={20} />}
          tone="green"
          href="/salaries"
        />
        <Stat
          label={`Salary entries · ${monthLabel(cur)}`}
          value={payrollQ.isLoading || loading ? '…' : `${payCur?.entries ?? 0} / ${stats.working}`}
          sub={pending ? `${pending} pending` : payCur ? 'All entered' : undefined}
          icon={<FiCalendar size={20} />}
          tone={pending ? 'red' : 'green'}
          href="/salaries"
        />

        <Panel title={`Next 30 days`} icon={<FiCalendar />} className="md:col-span-2">
          {loading ? <Empty>Loading…</Empty> : stats.events.length === 0 ? <Empty>Nothing coming up.</Empty> : (
            <ul className="divide-y divide-gray-100 max-h-72 overflow-auto">
              {stats.events.map((e) => (
                <li key={`${e.kind}-${e.employeeId}`} className="py-2 flex items-center gap-3 text-sm">
                  <span className={`shrink-0 w-24 text-center text-xs font-medium px-2 py-0.5 rounded ${EVENT_TONE[e.kind]}`}>{e.kind}</span>
                  <Link href={`/employees/${e.employeeId}`} className="flex-1 truncate text-gray-800 hover:text-blue-600">
                    {e.name}{e.note && <span className="text-gray-500"> · {e.note}</span>}
                  </Link>
                  <span className="shrink-0 text-gray-500">{formatDateToDayMonYear(e.date)}</span>
                  <span className="shrink-0 w-16 text-right font-medium text-gray-700">{e.inDays === 0 ? 'Today' : `${e.inDays}d`}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Team by department" icon={<FiUsers />}>
          {loading ? <Empty>Loading…</Empty> : <Bars rows={stats.byDepartment} total={stats.working} />}
        </Panel>

        <Panel title="Location & contract" icon={<FiBriefcase />}>
          {loading ? <Empty>Loading…</Empty> : (
            <div className="space-y-4">
              <Bars rows={stats.byLocation} total={stats.working} />
              <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-100">
                {stats.byContract.map(([k, n]) => (
                  <span key={k} className="text-xs px-2 py-1 rounded bg-gray-100 text-gray-700 capitalize">{k} · {n}</span>
                ))}
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Recent joiners · 90 days" icon={<FiUserPlus />}>
          {loading ? <Empty>Loading…</Empty> : stats.recentJoiners.length === 0 ? <Empty>No new joiners.</Empty> : (
            <ul className="divide-y divide-gray-100">
              {stats.recentJoiners.slice(0, 6).map((j) => (
                <li key={j.employeeId} className="py-2 text-sm">
                  <Link href={`/employees/${j.employeeId}`} className="block truncate text-gray-800 hover:text-blue-600">{j.name}</Link>
                  <p className="text-xs text-gray-500 truncate">{[j.role, formatDateToDayMonYear(j.date)].filter(Boolean).join(' · ')}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Data health" icon={<FiAlertTriangle />}>
          {loading ? <Empty>Loading…</Empty> : stats.dataGaps.length === 0 ? <Empty>All working employees have complete records.</Empty> : (
            <ul className="space-y-2">
              {stats.dataGaps.map((g) => (
                <li key={g.label} className="text-sm" title={g.names.join(', ')}>
                  <div className="flex justify-between"><span className="text-gray-700">{g.label}</span><span className="font-medium text-amber-700">{g.names.length}</span></div>
                  <p className="text-xs text-gray-500 truncate">{g.names.join(', ')}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recent logins" icon={<FiLogIn />} className="md:col-span-2">
          {loginsQ.isLoading ? <Empty>Loading…</Empty> : loginsQ.isError ? <Empty>Couldn&apos;t load login activity.</Empty> : !loginsQ.data?.length ? <Empty>No logins yet.</Empty> : (
            <ul className="divide-y divide-gray-100">
              {loginsQ.data.map((l) => (
                <li key={l.id} className="py-2 flex items-center gap-3 text-sm">
                  <span className={`shrink-0 w-20 text-center text-xs font-medium px-2 py-0.5 rounded capitalize ${l.userType === 'admin' ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-700'}`}>{l.userType || '-'}</span>
                  <span className="flex-1 truncate text-gray-800">{l.name}</span>
                  <span className="hidden md:inline shrink-0 text-gray-500 truncate max-w-40">{l.where}</span>
                  <span className="shrink-0 text-gray-500">{l.at ? formatDateToDayMonYearWithTime(l.at) : '-'}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </DashboardLayout>
  );
}
