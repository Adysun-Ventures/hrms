import { adminDb, getCaller } from '../lib/firebaseAdmin';

const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Narrow server-side lookups for checks the browser can no longer do itself once
 * Firestore only lets employees read their own records. Each answer is the minimum needed:
 *  - pan   (signed in): { exists }  (PAN already used by an employee or an old enquiry)
 *  - phone (signed in): { user: { id, userType } | null }
 *  - name  (signed in): { name }
 *  - employmentId (signed in): { isUnique, existingEmployment }  (only active records conflict)
 *  - freeEmploymentIds (signed in): { ids }  random ADV<1-999> IDs no employment record has ever used
 */
export default async function handler(req: Request) {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const body = await req.json().catch(() => ({}));
  const kind = String(body?.kind || '');
  const value = String(body?.value || '').trim();
  const db = adminDb();

  const caller = await getCaller(req);
  if (!caller) return Response.json({ error: 'Not signed in' }, { status: 401 });

  if (kind === 'pan') {
    if (!value) return Response.json({ exists: false });
    const [enq, emp] = await Promise.all([
      db.collection('enquiries').where('pan', '==', value).limit(1).get(),
      db.collection('employees').where('panCard', '==', value).limit(1).get(),
    ]);
    return Response.json({ exists: !enq.empty || !emp.empty });
  }

  if (kind === 'phone') {
    const phone = value.replace(/^\+91/, '');
    const admin = await db.collection('admins').where('mobile', '==', phone).limit(1).get();
    if (!admin.empty && admin.docs[0].data().active) {
      return Response.json({ user: { id: admin.docs[0].id, userType: 'admin' } });
    }
    const emp = await db.collection('employees').where('phone', 'in', [phone, `+91${phone}`]).limit(1).get();
    return Response.json({ user: emp.empty ? null : { id: emp.docs[0].id, userType: 'employee' } });
  }

  if (kind === 'name') {
    const col = body?.collection === 'admins' ? 'admins' : 'employees';
    if (!value) return Response.json({ name: '' });
    const snap = await db.collection(col).doc(value).get();
    const name = String(snap.data()?.name || '');
    return Response.json({ name: col === 'employees' ? titleCase(name) : name });
  }

  if (kind === 'employmentId') {
    if (!value) return Response.json({ isUnique: true, existingEmployment: null });
    const excludeId = String(body?.excludeId || '');
    const snap = await db.collection('employments').where('employmentId', '==', value).get();
    // Historical employments may share an ID; only an active one conflicts.
    const active = snap.docs.find((d) => {
      if (d.id === excludeId) return false;
      const x = d.data();
      return !(x.endDate || x.isResignation === true || x.is_resigned === true || x.employmentStatus === 'resigned'
        || x.resignedDate || x.lastWorkingDay || x.lastWorkingDate);
    });
    if (!active) return Response.json({ isUnique: true, existingEmployment: null });
    const x = active.data();
    return Response.json({
      isUnique: false,
      existingEmployment: {
        id: active.id,
        employeeId: x.employeeId,
        endDate: x.endDate ?? null,
        isResignation: x.isResignation ?? null,
        is_resigned: x.is_resigned ?? null,
        employmentStatus: x.employmentStatus ?? null,
      },
    });
  }

  if (kind === 'freeEmploymentIds') {
    const count = Math.min(Math.max(Number(body?.count) || 4, 1), 10);
    const snap = await db.collection('employments').select('employmentId').get();
    // Compare numbers so ADV023 and ADV23 count as the same ID.
    const used = new Set(snap.docs.map((d) => Number(String(d.get('employmentId') || '').replace(/^ADV/i, ''))));
    const free: number[] = [];
    for (let n = 1; n <= 999; n += 1) if (!used.has(n)) free.push(n);
    for (let i = free.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [free[i], free[j]] = [free[j], free[i]];
    }
    return Response.json({ ids: free.slice(0, count).map((n) => `ADV${n}`) });
  }

  return Response.json({ error: 'Unknown lookup' }, { status: 400 });
}

export const config = { path: '/api/lookup' };
