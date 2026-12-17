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

    let exited = false;
    if (emps) {
      const latest = emps.docs
        .map((d) => d.data())
        .sort((a, b) => (toMs(b.updatedAt) || toMs(b.startDate || b.joiningDate)) - (toMs(a.updatedAt) || toMs(a.startDate || a.joiningDate)))[0];
      const status = String(latest?.employeeStatus || '').trim().toLowerCase();
      // employeeStatus only means "exited" once a resignation is recorded (same rule as the app's session restore).
      exited = latest?.isResignation === true && status === 'exited';
      if (status === 'terminated') {
        return Response.json(
          { error: 'Your account is locked because your employment status is Terminated.' },
          { status: 403 }
        );
      }
    }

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

    // Session + login log are written here, in one batch, so the browser needs no Firestore round trips to log in.
    // Netlify knows the caller's IP/city; device/browser are parsed from the user agent by the browser.
    const now = new Date();
    const batch = db.batch();
    // Backfill the admin-viewable copy for passwords set before it was kept.
    const enc = cred.get('enc') ? null : encryptPassword(password);
    if (enc) batch.update(cred.ref, { enc });
    const sessionRef = role === 'admin' ? db.collection('admin_sessions').doc() : null;
    if (sessionRef) {
      batch.set(sessionRef, {
        adminId: uid,
        adminName: data.name || '',
        adminEmail: data.email || '',
        adminMobile: data.mobile || '',
        createdAt: now,
        expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        isActive: true,
      });
    }
    const sessionId = sessionRef ? sessionRef.id : uid;
    const logRef = db.collection('login_logs').doc();
    const meta = (v: unknown) => String(v || '').slice(0, 300) || '-';
    batch.set(logRef, {
      userId: uid,
      userType: role,
      userName: data.name || '',
      ipAddress: context?.ip || '-',
      city: context?.geo?.city || '-',
      deviceType: meta(body?.deviceType),
      userAgent: meta(req.headers.get('user-agent')),
      browserNameVersion: meta(body?.browserNameVersion),
      sessionId,
      sessionOpenedAt: now,
      sessionLastSeenAt: now,
      sessionClosedAt: null,
      sessionClosedThrough: null,
      createdAt: now,
      updatedAt: now,
    });
    const [token] = await Promise.all([
      adminAuth().createCustomToken(uid, { role, employeeId: role === 'employee' ? uid : null }),
      batch.commit(),
    ]);

    return Response.json({ token, user, sessionId, loginLogId: logRef.id, exited });
  } catch (error) {
    console.error('Login failed:', error);
    return Response.json({ error: 'Login is unavailable right now. Please try again.' }, { status: 500 });
  }
}

export const config = { path: '/api/auth/login' };
