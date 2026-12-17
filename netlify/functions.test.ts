import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { decryptPassword, encryptPassword, hashPassword, verifyPassword } from './lib/password';
import login from './functions/auth-login';

const post = (body: unknown) =>
  new Request('http://x/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

describe('functions', () => {
  it('each declares a unique /api path', async () => {
    const configs = await Promise.all(
      readdirSync('netlify/functions')
        .filter((f) => f.endsWith('.ts'))
        .map(async (f) => (await import(`./functions/${f}`)).config)
    );
    const paths = configs.filter((c) => !c.schedule).map((c) => c.path as string);
    expect(paths.every((p) => p.startsWith('/api/'))).toBe(true);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('rejects wrong methods with 405', async () => {
    const res = await login(new Request('http://x/api/auth/login'));
    expect(res.status).toBe(405);
    expect(res.headers.get('allow')).toBe('POST');
  });

  it('rejects malformed login input before touching the database', async () => {
    for (const body of [{}, { phone: '123', password: 'x' }, { phone: '9876543210', password: '' }]) {
      const res = await login(post(body));
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'Invalid mobile number or password.' });
    }
  });
});

describe('password hashing', () => {
  it('verifies the right password only', async () => {
    const h = await hashPassword('s3cret');
    expect(h).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(await verifyPassword('s3cret', h)).toBe(true);
    expect(await verifyPassword('wrong', h)).toBe(false);
    expect(await verifyPassword('s3cret', 'plain')).toBe(false);
  });
});

describe('admin-viewable password copy', () => {
  it('round-trips with the key and fails safe without it', () => {
    process.env.PASSWORD_VIEW_KEY = 'test-key';
    const enc = encryptPassword('s3cret')!;
    expect(enc).not.toContain('s3cret');
    expect(decryptPassword(enc)).toBe('s3cret');
    expect(decryptPassword(enc.replace(/.$/, (c) => (c === '0' ? '1' : '0')))).toBeNull();
    expect(decryptPassword(undefined)).toBeNull();
    process.env.PASSWORD_VIEW_KEY = 'other-key';
    expect(decryptPassword(enc)).toBeNull();
    delete process.env.PASSWORD_VIEW_KEY;
    expect(encryptPassword('s3cret')).toBeNull();
  });
});
