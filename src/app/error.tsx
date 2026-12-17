import { useEffect, useState } from 'react';
import { isRouteErrorResponse, Link, useLocation, useNavigate, useParams, useRouteError } from 'react-router-dom';
import { FiAlertTriangle, FiArrowLeft, FiCheck, FiChevronDown, FiCopy, FiHome, FiRefreshCw } from 'react-icons/fi';
import { errorCode } from '@/lib/errorCode';

declare const __APP_VERSION__: string;

// "/employees/abc123/edit" → "EMPLOYEES-EDIT" (route params dropped, so the tag names the page, not the record).
function pageTag(pathname: string, params: Record<string, string | undefined>) {
  const ids = new Set(Object.values(params));
  const parts = pathname.split('/').filter((s) => s && !ids.has(decodeURIComponent(s)));
  return parts.join('-').replace(/[^a-z0-9-]/gi, '').toUpperCase() || 'HOME';
}

export default function RouteError() {
  const error = useRouteError();
  const { pathname } = useLocation();
  const params = useParams();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);

  const err = isRouteErrorResponse(error)
    ? { status: error.status, message: `${error.status} ${error.statusText}` }
    : (error as Error);
  const code = errorCode(`UI-${pageTag(pathname, params)}`, err);
  const isChunk = code.endsWith('-CHUNK');
  const time = new Date().toLocaleString('en-IN');
  const details = [
    `Code: ${code}`,
    `Page: ${pathname}`,
    `Time: ${time}`,
    `Version: ${__APP_VERSION__}`,
    `Message: ${err?.message ?? String(error)}`,
    ...(error instanceof Error && error.stack ? ['', error.stack.split('\n').slice(0, 6).join('\n')] : []),
  ].join('\n');

  useEffect(() => console.error(`[${code}]`, error), [code, error]);

  const copy = () =>
    navigator.clipboard?.writeText(details).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });

  const btn = 'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium';
  const hollow = `${btn} border border-gray-300 text-gray-700 hover:bg-gray-50`;

  return (
    <div className="app-shell flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 via-white to-red-50 p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
        <div className="h-1.5 bg-gradient-to-r from-red-500 via-orange-400 to-amber-300" />
        <div className="p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-500 ring-8 ring-red-50/50">
              <FiAlertTriangle size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">
                {isChunk ? 'A new version is available' : 'Something went wrong'}
              </h1>
              <p className="mt-1 text-sm text-gray-600">
                {isChunk
                  ? 'The app was updated while this tab was open. Reload to continue.'
                  : 'Your data is safe. Try reloading the page. If it keeps happening, send a screenshot of this screen to HR.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={copy}
            title="Copy error details"
            className="mt-6 flex w-full items-center justify-between gap-3 rounded-xl border border-dashed border-red-300 bg-red-50/60 px-4 py-3 text-left hover:bg-red-50"
          >
            <span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-red-400">Error code</span>
              <span className="font-mono text-lg font-bold text-red-700 break-all select-all">{code}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-red-600">
              {copied ? <FiCheck /> : <FiCopy />} {copied ? 'Copied' : 'Copy'}
            </span>
          </button>
          <p className="mt-2 text-[11px] text-gray-400">
            {time} · {__APP_VERSION__} · {pathname}
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" onClick={() => location.reload()} className={`${btn} bg-green-600 text-white hover:bg-green-700`}>
              <FiRefreshCw /> Reload page
            </button>
            <button type="button" onClick={() => navigate(-1)} className={hollow}>
              <FiArrowLeft /> Go back
            </button>
            <Link to="/" className={hollow}>
              <FiHome /> Home
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="mt-6 flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-700"
          >
            <FiChevronDown className={open ? 'rotate-180' : ''} /> Technical details
          </button>
          {open && (
            <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-gray-900 p-3 text-[11px] leading-relaxed text-gray-100">
              {details}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
