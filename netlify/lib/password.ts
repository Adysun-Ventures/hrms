import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

/** Stored as `scrypt$<salt hex>$<key hex>`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, saltHex, keyHex] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const key = await scryptAsync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(key, expected);
}


// Admin-viewable copy (user's choice, 2026-12-14): AES-256-GCM, key from PASSWORD_VIEW_KEY (server env only).
const viewKey = () => {
  const secret = process.env.PASSWORD_VIEW_KEY;
  return secret ? createHash('sha256').update(secret).digest() : null;
};

/** `iv$tag$ciphertext` (hex), or null when PASSWORD_VIEW_KEY is not set. */
export function encryptPassword(password: string): string | null {
  const key = viewKey();
  if (!key) return null;
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(password, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString('hex')).join('$');
}

/** Null when there is no copy or it can't be decrypted (e.g. the key changed). */
export function decryptPassword(stored?: string | null): string | null {
  const key = viewKey();
  const [iv, tag, data] = String(stored || '').split('$');
  if (!key || !iv || !tag || !data) return null;
  try {
    const d = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex'));
    d.setAuthTag(Buffer.from(tag, 'hex'));
    return Buffer.concat([d.update(Buffer.from(data, 'hex')), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}
