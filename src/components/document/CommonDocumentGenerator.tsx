
import { useEffect } from 'react';
import Link from '@/lib/link';
import { getDocumentGroupsForRole } from '@/utils/document';
import type { DocumentRole } from '@/templates/documents';

export default function CommonDocumentGenerator({ role }: { role: DocumentRole }) {
  const groups = getDocumentGroupsForRole(role);
  const hrefOf = (t: { adminHref: string; employeeHref: string }) => (role === 'admin' ? t.adminHref : t.employeeHref);
  const hrefs = groups.flatMap((g) => g.items.map(hrefOf));

  // Dev only: `next dev` builds a route on first visit, which made the first card click slow.
  // Request each card route in the background (one at a time) so it's built before the click.
  // Production builds every route ahead of time and <Link> prefetches, so nothing to do there.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let cancelled = false;
    (async () => {
      for (const href of Array.from(new Set(hrefs))) {
        if (cancelled) return;
        await fetch(href, { credentials: 'same-origin' }).catch(() => {});
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  return (
    <div className="pt-6">
      {groups.map((g, gi) => (
          <section key={g.label} className={gi ? 'mt-6 pt-6 border-t border-gray-200' : ''}>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500 mb-3">{g.label}</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {g.items.map((doc) => (
                <Link
                  key={doc.key}
                  href={hrefOf(doc)}
                  className="block bg-white p-6 rounded-lg shadow-sm hover:shadow-md border border-gray-100"
                >
                  <div className="flex items-center mb-3">
                    <div className={`p-2 rounded-lg mr-3 ${g.iconClass}`}>{doc.icon}</div>
                    <h2 className="text-lg font-semibold text-slate-800">{doc.title}</h2>
                  </div>
                  <p className="text-slate-800 text-sm">{doc.description}</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}
