import { describe, expect, it } from 'vitest';
import { errorCode, pageTag } from './errorCode';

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

describe('pageTag', () => {
  it('names the page, not the record', () => {
    expect(pageTag('/employees/abc123/edit', { id: 'abc123' })).toBe('EMPLOYEES-EDIT');
    expect(pageTag('/employees/Xk9QzLm2PqRs7TuVwYa1/edit')).toBe('EMPLOYEES-EDIT');
    expect(pageTag('/dashboard/documents/v2/lwd-confirmation-mail')).toBe('DASHBOARD-DOCUMENTS-V2-LWD-CONFIRMATION-MAIL');
    expect(pageTag('/')).toBe('HOME');
  });
});
