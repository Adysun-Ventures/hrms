import { adminAuth, adminDb } from '../lib/firebaseAdmin';
import { encryptPassword, verifyPassword } from '../lib/password';

const INVALID = 'Invalid mobile number or password.';

const toMs = (v: any) => {
  if (!v) return 0;
  if (typeof v?.toDate === 'function') return v.toDate().getTime() || 0;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? 0 : t;
};

/**
 * Mobile + password login. The password is checked here (never in the browser) against
 * `credentials/{uid}` and the response carries a Firebase custom token whose claims
 * (`role`, `employeeId`) are what firestore.rules check.
 */
export default async function handler(req: Request, context?: { ip?: string; geo?: { city?: string } }) {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  try {
    const body = await req.json().catch(() => ({}));
    const digits = String(body?.phone || '').replace(/\D/g, '');
    const phone = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
    const password = String(body?.password || '');
    if (phone.length !== 10 || !password) return Response.json({ error: INVALID }, { status: 401 });

    const db = adminDb();
    let role: 'admin' | 'employee';
    const [adminSnap, empSnap] = await Promise.all([
      db.collection('admins').where('mobile', '==', phone).limit(1).get(),
      db.collection('employees').where('phone', 'in', [phone, `+91${phone}`]).limit(1).get(),
    ]);
    let userDoc = adminSnap.docs[0];
    if (userDoc && userDoc.data().active) {
      role = 'admin';
    } else {
      userDoc = empSnap.docs[0];
      if (!userDoc) return Response.json({ error: INVALID }, { status: 401 });
      role = 'employee';
    }

    const uid = userDoc.id;
    const data = userDoc.data();
    const [cred, emps] = await Promise.all([
      db.collection('credentials').doc(uid).get(),
      role === 'employee' ? db.collection('employments').where('employeeId', '==', uid).get() : null,
    ]);

    // Passwords live only as scrypt hashes in credentials/{uid} (all users migrated 2026-11-11).
    if (!cred.exists || !(await verifyPassword(password, cred.data()?.hash))) {
      return Response.json({ error: INVALID }, { status: 401 });
    }
    // Backfill the admin-viewable copy for passwords set before it was kept.
    if (!cred.get('enc')) {
      const enc = encryptPassword(password);
      if (enc) await cred.ref.update({ enc });
    }

    if (emps) {
      const latest = emps.docs
        .map((d) => d.data())
        .sort((a, b) => (toMs(b.updatedAt) || toMs(b.startDate || b.joiningDate)) - (toMs(a.updatedAt) || toMs(a.startDate || a.joiningDate)))[0];
      if (String(latest?.employeeStatus || '').trim().toLowerCase() === 'terminated') {
        return Response.json(
          { error: 'Your account is locked because your employment status is Terminated.' },
          { status: 403 }
        );
      }
    }

    const token = await adminAuth().createCustomToken(uid, { role, employeeId: role === 'employee' ? uid : null });

    const user =
      role === 'admin'
        ? {
            id: uid,
            name: data.name || '',
            email: data.email || '',
            mobile: data.mobile || '',
            active: Boolean(data.active),
            isAdmin: true,
            userType: 'admin',
          }
        : {
            id: uid,
            name: data.name || '',
            email: data.email || '',
            phone: data.phone || '',
            status: data.status || 'inactive',
            employmentStatus: data.employmentStatus || '',
            is_resigned: data.is_resigned === true || data.is_resigned === 'true' || data.is_resigned === 1,
            isEmployee: true,
            isAdmin: false,
            userType: 'employee',
          };

    // Netlify knows the caller's IP/city; third-party lookups from the browser get blocked.
    const network = { ipAddress: context?.ip || '-', city: context?.geo?.city || '-' };
    return Response.json({ token, user, network });
  } catch (error) {
    console.error('Login failed:', error);
    return Response.json({ error: 'Login is unavailable right now. Please try again.' }, { status: 500 });
  }
}

export const config = { path: '/api/auth/login' };
