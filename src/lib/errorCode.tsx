import toast from 'react-hot-toast';

// Firebase / HTTP-ish failure → short reason so a screenshot says *why* as well as *where*.
const REASONS: Record<string, string> = {
  'permission-denied': '403',
  unauthenticated: '401',
  'not-found': '404',
  'already-exists': '409',
  'invalid-argument': '400',
  'failed-precondition': '412',
  'resource-exhausted': '429',
  unavailable: '503',
  'deadline-exceeded': '504',
  TypeError: 'TYPE',
  ReferenceError: 'REF',
  RangeError: 'RANGE',
  SyntaxError: 'SYNTAX',
};

const CHUNK = /dynamically imported module|Importing a module script failed|Loading chunk/i;

export function errorReason(err: unknown): string {
  const e = err as { code?: string; status?: number; name?: string; message?: string } | null;
  if (CHUNK.test(e?.message ?? '')) return 'CHUNK';
  if (typeof e?.status === 'number') return String(e.status);
  if (globalThis.navigator?.onLine === false) return 'OFFLINE';
  const code = e?.code?.replace(/^\w+\//, ''); // "auth/network-request-failed" → "network-request-failed"
  return (code && REASONS[code]) || (e?.name && REASONS[e.name]) || (code ? code.toUpperCase().slice(0, 12) : '500');
}

/** `where` is a unique tag per call site (grep the code's prefix to find it), e.g. "SAL-ADD". */
export const errorCode = (where: string, err: unknown) => `${where}-${errorReason(err)}`;

export function toastError(where: string, err: unknown, fallback: string, id?: string) {
  const code = errorCode(where, err);
  // Our own thrown messages ("Employment ID already exists") are user-friendly; Firebase's raw ones aren't.
  const msg = err instanceof Error && err.message && !(err as { code?: string }).code ? err.message : fallback;
  console.error(`[${code}]`, err);
  toast.error(
    <span>
      {msg}
      <span className="block mt-0.5 font-mono text-[11px] text-gray-500 select-all">Error code: {code}</span>
    </span>,
    { id, duration: 8000 },
  );
  return code;
}
