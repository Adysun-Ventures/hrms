import './app/globals.css';
import { createRoot } from 'react-dom/client';
import type { ComponentType, ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import QueryProvider from '@/components/providers/QueryProvider';
import SessionGate from '@/components/auth/SessionGate';
import RouteError from '@/app/error';
import { dirOf, toRoutePath } from '@/lib/routes';
import { fetchEmpDetails } from '@/lib/empDetails';
import { Toaster } from 'react-hot-toast';
import { pageTag, toastError } from '@/lib/errorCode';

// Errors no try/catch handled (button handlers, timers, stray promises): tell the user, with a code.
const uncaught = (err: unknown) => {
  if (/ResizeObserver loop/.test(String((err as Error)?.message ?? err))) return; // harmless browser noise
  toastError(`APP-${pageTag(location.pathname)}`, err, 'Something went wrong. Please try again.', 'uncaught');
};
addEventListener('error', (e) => e.error && uncaught(e.error)); // no e.error = cross-origin "Script error.", nothing to show
addEventListener('unhandledrejection', (e) => uncaught(e.reason));

// Public QR page: fire its API call now, in parallel with the page chunk download.
const qr = location.pathname.match(/^\/emp_details\/([^/]+)\/?$/);
if (qr) fetchEmpDetails(decodeURIComponent(qr[1]).trim()).catch(() => {});

// File-based routes, same folders as before: src/app/employees/[id]/page.tsx -> /employees/:id.
// Each page is its own lazily loaded chunk.
const pages = import.meta.glob<{ default: ComponentType }>('./app/**/page.{tsx,jsx}');
const layouts = import.meta.glob<{ default: ComponentType<{ children: ReactNode }> }>('./app/**/layout.tsx', {
  eager: true,
});

const routes = Object.entries(pages).map(([file, load]) => {
  const dir = dirOf(file);
  const wrappers = Object.entries(layouts)
    .filter(([l]) => `${dir}/`.startsWith(`${dirOf(l)}/`))
    .sort(([a], [b]) => a.length - b.length)
    .map(([, m]) => m.default)
    .reverse();
  return {
    path: toRoutePath(dir),
    lazy: async () => {
      const Page = (await load()).default;
      return {
        Component: () => wrappers.reduce<ReactNode>((child, Layout) => <Layout>{child}</Layout>, <Page />),
      };
    },
  };
});

declare const __APP_VERSION__: string; // set in vite.config.ts

// Shown while the first page's code chunk downloads (instead of a blank screen).
const spinner = (
  <div className="min-h-screen flex items-center justify-center bg-gray-50">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
  </div>
);

// Public pages skip the auth providers so they don't wait for session restore.
const isPublic = (r: { path: string }) => r.path.startsWith('/emp_details');

const router = createBrowserRouter([
  ...routes.filter(isPublic).map((r) => ({ ...r, errorElement: <RouteError />, hydrateFallbackElement: spinner })),
  {
    element: (
      <QueryProvider>
        <AuthProvider>
          <Outlet />
          <span className="fixed bottom-1 right-2 z-50 text-[10px] text-gray-400/70 pointer-events-none select-none">
            {__APP_VERSION__}
          </span>
        </AuthProvider>
      </QueryProvider>
    ),
    errorElement: <RouteError />,
    hydrateFallbackElement: spinner,
    children: [{ element: <SessionGate />, children: [...routes.filter((r) => !isPublic(r)), { path: '*', element: <Navigate to="/" replace /> }] }],
  },
]);

createRoot(document.getElementById('root')!).render(
  <>
    <RouterProvider router={router} />
    <Toaster position="top-center" />
  </>,
);
