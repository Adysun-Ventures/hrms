import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { getQueryClient } from '@/lib/queryClient';
import { queryKeys } from '@/lib/queryKeys';
import { getEmployees, getEmployments } from '@/utils/firebaseUtils';
import { db } from '@/firebase/config';
import type { DocumentRole, DocumentTemplate } from '@/templates/documents';
import { DOCUMENT_TEMPLATES } from '@/templates/documents';

export function getDocumentTemplatesForRole(role: DocumentRole): DocumentTemplate[] {
  return DOCUMENT_TEMPLATES.filter((t) => t.roles.includes(role));
}

/** Cards split into Documents and Mails sections; `iconClass` tints each section's icons. */
export function getDocumentGroupsForRole(role: DocumentRole) {
  const all = getDocumentTemplatesForRole(role);
  const isMail = (t: DocumentTemplate) => t.key.endsWith('-mail');
  return [
    { label: 'Documents', iconClass: 'bg-blue-50 text-blue-600', items: all.filter((t) => !isMail(t)) },
    { label: 'Mails', iconClass: 'bg-amber-50 text-amber-600', items: all.filter(isMail) },
  ].filter((g) => g.items.length > 0);
}


/**
 * Employees a document generator may pick from.
 * Logged-in employee → only their own record (single doc read); admin → the shared, cached
 * employees list (same cache as the Employees page/dashboard, so usually zero reads).
 */
export async function fetchDocEmployees(selfEmployeeId?: string | null): Promise<any[]> {
  if (selfEmployeeId) {
    const snap = await getDoc(doc(db, 'employees', selfEmployeeId));
    return snap.exists() ? [{ ...snap.data(), id: snap.id }] : [];
  }
  return getQueryClient().fetchQuery({ queryKey: queryKeys.employees.list(), queryFn: getEmployees });
}

/** Employment rows for the generators: admin → cached employments list; employee → own rows only (rules). */
export async function fetchDocEmployments(selfEmployeeId?: string | null): Promise<any[]> {
  const qc = getQueryClient();
  if (!selfEmployeeId) return qc.fetchQuery({ queryKey: queryKeys.employments.list(), queryFn: getEmployments });
  return qc.fetchQuery({
    queryKey: [...queryKeys.employments.byEmployee(selfEmployeeId), 'self'],
    queryFn: async () => {
      const snap = await getDocs(query(collection(db, 'employments'), where('employeeId', '==', selfEmployeeId)));
      return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    },
  });
}

/** One employee's employment rows, from the same cache. */
export async function fetchDocEmploymentsFor(employeeId: string, selfEmployeeId?: string | null): Promise<any[]> {
  return (await fetchDocEmployments(selfEmployeeId)).filter((e) => e.employeeId === employeeId);
}

/** Group employment rows by employee, keeping the latest (by start/joining date) or earliest. */
export function employmentMapBy(rows: any[], pick: 'latest' | 'earliest' | 'any' = 'latest'): Record<string, any> {
  const ms = (e: any) => {
    const v = e?.startDate || e?.joiningDate;
    const d = typeof v?.toDate === 'function' ? v.toDate() : new Date(v);
    return Number.isNaN(d?.getTime?.()) ? 0 : d.getTime();
  };
  const map: Record<string, any> = {};
  for (const e of rows) {
    const cur = map[e.employeeId];
    if (!cur || (pick === 'latest' && ms(e) > ms(cur)) || (pick === 'earliest' && ms(e) < ms(cur))) map[e.employeeId] = e;
  }
  return map;
}
