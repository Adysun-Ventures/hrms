import { FieldValue } from 'firebase-admin/firestore';
import { adminDb, getCaller } from '../lib/firebaseAdmin';
import { decryptPassword, encryptPassword, hashPassword } from '../lib/password';

/**
 * Admins only. `{ uid, password }` sets a password; `{ uid, action: 'view' }` returns the stored copy
 * (`password: null` when none exists, e.g. set before viewable copies were kept).
 */
export default async function handler(req: Request) {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const caller = await getCaller(req);
  if (!caller) return Response.json({ error: 'Not signed in' }, { status: 401 });
  if (caller.role !== 'admin') {
    return Response.json({ error: 'Only an admin can view or change passwords' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const uid = String(body?.uid || '');
  if (!uid) return Response.json({ error: 'Missing uid' }, { status: 400 });
  const ref = adminDb().collection('credentials').doc(uid);

  if (body?.action === 'view') {
    const snap = await ref.get();
    return Response.json({ password: decryptPassword(snap.get('enc')) });
  }

  const password = String(body?.password || '');
  if (password.length < 4) {
    return Response.json({ error: 'Password must be at least 4 characters' }, { status: 400 });
  }
  await ref.set({
    hash: await hashPassword(password),
    enc: encryptPassword(password),
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: caller.uid,
  });
  return Response.json({ ok: true });
}

export const config = { path: '/api/auth/password' };
