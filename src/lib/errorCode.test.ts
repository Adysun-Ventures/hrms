import { describe, expect, it } from 'vitest';
import { errorCode } from './errorCode';

describe('errorCode', () => {
  it('maps failures to readable reasons', () => {
    expect(errorCode('SAL-ADD', { code: 'permission-denied' })).toBe('SAL-ADD-403');
    expect(errorCode('X', { code: 'auth/unavailable' })).toBe('X-503');
    expect(errorCode('X', new TypeError('a is undefined'))).toBe('X-TYPE');
    expect(errorCode('X', new Error('Failed to fetch dynamically imported module'))).toBe('X-CHUNK');
    expect(errorCode('X', { status: 404 })).toBe('X-404');
    expect(errorCode('X', new Error('boom'))).toBe('X-500');
  });
});
