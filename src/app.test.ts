import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { dirOf, toRoutePath } from '@/lib/routes';
import { isProtected } from '@/components/auth/SessionGate';
import { computeCtcBreakdown } from '@/components/pdf/CtcBreakdownTable';
import { isExternal } from '@/lib/link';
import { trimTrailingSlash } from '@/lib/navigation';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const srcFiles = walk('src').filter((f) => /\.(tsx?|jsx?)$/.test(f) && !/\.test\./.test(f));
const pageKeys = srcFiles.filter((f) => /\/page\.(tsx|jsx)$/.test(f)).map((f) => `./${relative('src', f)}`);

describe('route table (same keys main.tsx gets from import.meta.glob)', () => {
  const paths = pageKeys.map((k) => toRoutePath(dirOf(k)));

  it('maps folders to router paths', () => {
    expect(toRoutePath(dirOf('./app/page.tsx'))).toBe('/');
    expect(toRoutePath(dirOf('./app/employees/[id]/edit/page.tsx'))).toBe('/employees/:id/edit');
    expect(toRoutePath(dirOf('./app/emp_details/[emp_id]/page.tsx'))).toBe('/emp_details/:emp_id');
  });

  it('gives every page a unique path', () => {
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('has the 41 screens (40 + Statements)', () => {
    expect(paths.length).toBe(41);
    for (const p of ['/login', '/dashboard', '/employee-dashboard', '/employees/:id', '/employments/:id/edit', '/salaries/:id/edit', '/employee/documents/:doc', '/dashboard/documents/v2/lwd-confirmation-mail', '/emp_details/:emp_id', '/statements']) {
      expect(paths).toContain(p);
    }
  });
});

describe('no Next.js left', () => {
  it('no source file imports next/*, uses server-only, or styled-jsx', () => {
    const offenders = srcFiles.filter((f) => /from ['"]next(\/|['"])|['"]server-only['"]|<style jsx/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('no page reads params as a promise prop', () => {
    const offenders = pageKeys.filter((k) => /use\(params\)|await params/.test(readFileSync(join('src', k), 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('session gate (was middleware.ts)', () => {
  it('protects the same routes', () => {
    for (const p of ['/dashboard', '/employees/x', '/employments', '/salaries/1', '/profile', '/employee-dashboard', '/employee/leaves', '/calculator', '/statements'])
      expect(isProtected(p), p).toBe(true);
  });
  it('leaves public routes open', () => {
    for (const p of ['/login', '/', '/employee', '/emp_details/ADV001']) expect(isProtected(p), p).toBe(false);
  });
});

describe('Link / navigation helpers', () => {
  it('sends only external hrefs to a plain <a>', () => {
    for (const h of ['https://adysunventures.com', 'mailto:hr@x.com', 'tel:+911', '//cdn.x', '#top']) expect(isExternal(h), h).toBe(true);
    for (const h of ['/dashboard', '/employees/1?tab=a', 'relative']) expect(isExternal(h), h).toBe(false);
  });
  it('drops trailing slashes like Next usePathname', () => {
    expect(trimTrailingSlash('/employees/')).toBe('/employees');
    expect(trimTrailingSlash('/employees')).toBe('/employees');
    expect(trimTrailingSlash('/')).toBe('/');
  });
});

describe('computeCtcBreakdown (offer + increment letter breakup)', () => {
  it('splits revised CTC so gross + variable = CTC, with PF on capped basic', () => {
    const c = computeCtcBreakdown({ joiningCtc: 600000, joiningVariablePay: 60000 }, true);
    expect(c.grossA + c.variableAnnual).toBe(600000);
    expect(c.basicM).toBe(22500);
    expect(c.pfM).toBe(1800); // 12% of min(22500, 15000)
    expect(c.netM).toBe(c.grossM - 200 - 1800);
    expect(c.ptA).toBe(2500);
    expect(c.netA).toBe(c.grossA - 2500 - 21600);
    expect(computeCtcBreakdown({ joiningCtc: 600000 }, false).pfM).toBe(0);
  });
});

describe('getLatestIncrement (increment letter current CTC)', () => {
  it('picks the latest dated increment, ignoring the undated joining-CTC placeholder', async () => {
    const { getLatestIncrement } = await import('@/app/doc_pages/pages/v2/AppraisalLetter.jsx');
    const employment = {
      joiningCtc: 500000,
      incrementedCtc: 500000,
      increments: [
        { incrementDate: '', incrementedCtc: 500000 },
        { incrementDate: '2026-04-01', incrementedCtc: 650000 },
        { incrementDate: '2025-04-01', incrementedCtc: 560000 },
      ],
    };
    expect(getLatestIncrement(employment)?.incrementedCtc).toBe(650000);
    expect(getLatestIncrement({ joiningCtc: 500000 })).toBeNull();
  });
});
