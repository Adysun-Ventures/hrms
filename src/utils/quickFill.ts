export type QuickFillFields = Partial<Record<
  'name' | 'dateOfBirth' | 'homeTown' | 'phone' | 'email' | 'currentAddress' | 'permanentAddress' | 'aadharCard' | 'panCard',
  string
>>;

export const QUICK_FILL_TEMPLATE = `Full Name:
Date of Birth (dd/mm/yyyy):
Home Town:
Mobile No.:
Email ID:
Current Address:
Permanent Address:
Aadhar Card Num:
PAN Card Num:`;

// Order matters: more specific labels first ("permanent address" before "address").
const LABELS: [keyof QuickFillFields, RegExp][] = [
  ['name', /^(full\s*name|name)/i],
  ['dateOfBirth', /^(date\s*of\s*birth|d\.?\s*o\.?\s*b\.?|birth\s*date)/i],
  ['homeTown', /^(home\s*town|native\s*place|native)/i],
  ['phone', /^(mobile|phone|contact)(\s*(no\.?|number|num))?/i],
  ['email', /^(e-?mail)(\s*(id|address))?/i],
  ['currentAddress', /^(current|present|residential)\s*address/i],
  ['permanentAddress', /^permanent\s*address/i],
  ['panCard', /^pan(\s*card)?(\s*(no\.?|number|num))?(?![a-z])/i],
  ['aadharCard', /^aadh?aa?r(\s*card)?(\s*(no\.?|number|num))?/i],
];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const iso = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return '';
  return dt.toISOString().slice(0, 10);
};

/** Accepts dd/mm/yyyy, dd-mm-yyyy, dd.mm.yyyy, yyyy-mm-dd, "12 Mar 1995", "March 12, 1995". Returns yyyy-mm-dd or ''. */
export function parseDob(raw: string): string {
  const s = raw.trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s\-/.]+([a-z]{3,})[\s\-/.,]+(\d{4})$/i);
  if (m) return iso(+m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[1]);
  m = s.match(/^([a-z]{3,})[\s.]+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i);
  if (m) return iso(+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2]);
  return '';
}

/** Parses "Label: value" lines. Lines without a known label continue the previous field (multi-line addresses). */
export function parseQuickFill(text: string): QuickFillFields {
  const raw: QuickFillFields = {};
  let current: keyof QuickFillFields | null = null;

  for (const line of text.split(/\r?\n/)) {
    const clean = line.replace(/^\s*[*\-•·\d.)]*\s*/, '').trim();
    if (!clean) continue;
    const hit = LABELS.find(([, re]) => re.test(clean));
    if (hit) {
      current = hit[0];
      raw[current] = clean.replace(hit[1], '').replace(/^\s*(\([^)]*\))?\s*[:=\-–—]?\s*/, '').trim();
    } else if (current) {
      raw[current] = [raw[current], clean].filter(Boolean).join(', ');
    }
  }

  const out: QuickFillFields = {};
  if (raw.name) out.name = raw.name;
  if (raw.homeTown) out.homeTown = raw.homeTown;
  if (raw.currentAddress) out.currentAddress = raw.currentAddress;
  if (raw.permanentAddress) out.permanentAddress = raw.permanentAddress;
  if (raw.email) out.email = raw.email.toLowerCase().replace(/\s+/g, '');
  if (raw.phone) out.phone = raw.phone.replace(/\D/g, '').slice(-10);
  if (raw.aadharCard) out.aadharCard = raw.aadharCard.replace(/\D/g, '').slice(0, 12);
  if (raw.panCard) out.panCard = raw.panCard.replace(/\s+/g, '').toUpperCase();
  if (raw.dateOfBirth) out.dateOfBirth = parseDob(raw.dateOfBirth);
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v)) as QuickFillFields;
}
