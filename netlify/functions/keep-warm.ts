// Logins after a quiet spell hit a cold function (module load + Google token + Firestore connection, ~1-1.5s).
// Every 5 minutes, run the login path for a number that can't exist (2 reads, no writes) so one instance stays warm.
// ponytail: keeps one instance warm; concurrent logins can still cold-start a second one.
export default async function handler() {
  const base = process.env.URL || 'https://hrms.adysunventures.com';
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'keep-warm' },
    body: JSON.stringify({ phone: '0000000000', password: 'keep-warm' }),
  }).catch((e) => ({ status: String(e) }));
  console.log('keep-warm login status:', res.status);
}

export const config = { schedule: '*/5 * * * *' };
