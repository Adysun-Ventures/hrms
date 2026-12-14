export type PublicEmployeeDetails = { name: string; employmentId: string; companyName: string };

const cache = new Map<string, Promise<PublicEmployeeDetails>>();

/** Public QR lookup; main.tsx starts it before React boots, the page reuses the same promise. */
export function fetchEmpDetails(id: string) {
  if (!cache.has(id)) {
    cache.set(id, (async () => {
      const res = await fetch(`/api/emp-details/${encodeURIComponent(id)}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Employee details not found.');
      return json as PublicEmployeeDetails;
    })());
  }
  return cache.get(id)!;
}
