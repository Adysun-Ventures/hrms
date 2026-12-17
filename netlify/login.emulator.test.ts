import { describe, expect, it } from 'vitest';
import { adminDb } from './lib/firebaseAdmin';
import { hashPassword } from './lib/password';
import login from './functions/auth-login';

// Full login against the Firestore emulator only, never the live project:
// FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIREBASE_PROJECT_ID=demo-hrms PASSWORD_VIEW_KEY=k npx vitest run netlify/login.emulator.test.ts
const onEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST) && process.env.FIREBASE_PROJECT_ID?.startsWith('demo-');

const post = (body: unknown) =>
  login(
    new Request('http://x/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': 'UA-test' },
      body: JSON.stringify(body),
    }),
    { ip: '1.2.3.4', geo: { city: 'Pune' } }
  );

describe.skipIf(!onEmulator)('login (emulator)', () => {
  it('writes session/log server-side and returns exited status', async () => {
    const db = adminDb();
    const hash = await hashPassword('pw');
    await Promise.all([
      db.doc('admins/a1').set({ mobile: '9000000001', name: 'Ad', active: true }), // no email: must not break the write
      db.doc('credentials/a1').set({ hash }),
      db.doc('employees/e1').set({ phone: '+919000000002', name: 'Em', status: 'active' }),
      db.doc('credentials/e1').set({ hash, enc: 'kept' }),
      db.doc('employments/m1').set({ employeeId: 'e1', isResignation: true, employeeStatus: 'Exited', updatedAt: new Date() }),
      db.doc('employees/e2').set({ phone: '9000000003', name: 'Term', status: 'active' }),
      db.doc('credentials/e2').set({ hash }),
      db.doc('employments/m2').set({ employeeId: 'e2', employeeStatus: 'terminated', updatedAt: new Date() }),
    ]);

    const admin = await (await post({ phone: '9000000001', password: 'pw', deviceType: 'Desktop', browserNameVersion: 'Firefox 1' })).json();
    expect(admin.user.userType).toBe('admin');
    expect(admin.exited).toBe(false);
    const session = (await db.doc(`admin_sessions/${admin.sessionId}`).get()).data()!;
    expect(session).toMatchObject({ adminId: 'a1', adminName: 'Ad', adminEmail: '', adminMobile: '9000000001', isActive: true });
    expect(session.expiresAt.toMillis() - session.createdAt.toMillis()).toBe(24 * 60 * 60 * 1000);
    const adminLog = (await db.doc(`login_logs/${admin.loginLogId}`).get()).data()!;
    expect(adminLog).toMatchObject({
      userId: 'a1', userType: 'admin', sessionId: admin.sessionId, ipAddress: '1.2.3.4', city: 'Pune',
      userAgent: 'UA-test', deviceType: 'Desktop', browserNameVersion: 'Firefox 1', sessionClosedAt: null,
    });

    const emp = await (await post({ phone: '9000000002', password: 'pw' })).json();
    expect(emp.user.userType).toBe('employee');
    expect(emp.exited).toBe(true);
    expect(emp.sessionId).toBe('e1');
    expect((await db.doc(`login_logs/${emp.loginLogId}`).get()).data()).toMatchObject({ userId: 'e1', sessionId: 'e1', deviceType: '-' });
    expect((await db.doc('credentials/e1').get()).get('enc')).toBe('kept');
    expect((await db.doc('credentials/a1').get()).get('enc')).toMatch(/^[0-9a-f]+\$/); // backfilled in the same batch

    const logsBefore = (await db.collection('login_logs').get()).size;
    expect((await post({ phone: '9000000003', password: 'pw' })).status).toBe(403);
    expect((await post({ phone: '9000000002', password: 'nope' })).status).toBe(401);
    expect((await post({ phone: '0000000000', password: 'keep-warm' })).status).toBe(401);
    expect((await db.collection('login_logs').get()).size).toBe(logsBefore);
  });
});
