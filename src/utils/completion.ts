import { salaryMonthStatus } from '@/utils/missingSalaryUtils';

/** key: form field name (or 'YYYY-M' for salary months), used to jump to the gap. */
export type Missing = { label: string; key: string };
export type Completion = { pct: number; done: number; total: number; missing: Missing[] };

const filled = (v: unknown) => (typeof v === 'number' ? v > 0 : String(v ?? '').trim() !== '');
const get = (o: any, path: string) => path.split('.').reduce((v, k) => v?.[k], o);

/** fields: [label, dotted path | alternative paths] */
export function fieldCompletion(obj: unknown, fields: [string, string | string[]][]): Completion {
  const missing = fields
    .filter(([, p]) => !(Array.isArray(p) ? p : [p]).some((k) => filled(get(obj, k))))
    .map(([label, p]) => ({ label, key: Array.isArray(p) ? p[0] : p }));
  const done = fields.length - missing.length;
  return { pct: fields.length ? Math.round((done / fields.length) * 100) : 0, done, total: fields.length, missing };
}

/** Months with a salary record vs months worked (current month excluded until due). */
export function salaryCompletion(employments: any[], salaries: any[], now = new Date()): Completion {
  const paid = salaries.map((s) => ({ year: Number(s.year), month: Number(s.month) }));
  const { status } = salaryMonthStatus(employments, paid, now);
  const missingKeys = [...status].filter(([, s]) => s === 'missing').map(([k]) => k);
  const done = [...status.values()].filter((s) => s === 'paid').length;
  const total = done + missingKeys.length;
  const label = (k: string) => {
    const [y, m] = k.split('-').map(Number);
    return new Date(y, m - 1).toLocaleString('en-IN', { month: 'short', year: 'numeric' });
  };
  return { pct: total ? Math.round((done / total) * 100) : 0, done, total, missing: missingKeys.map((key) => ({ label: label(key), key })) };
}

export const PERSONAL_FIELDS: [string, string | string[]][] = [
  ['Name', 'name'], ['Email', 'email'], ['Phone', 'phone'], ['Date of Birth', 'dateOfBirth'],
  ['Blood Group', 'bloodGroup'], ['Home Town', 'homeTown'], ['Current Address', 'currentAddress'],
  ['Permanent Address', 'permanentAddress'], ['Aadhar Card', 'aadharCard'], ['PAN Card', 'panCard'],
  ['Graduation', 'graduation.degree'], ['10th Standard', 'tenthStandard.schoolName'],
];

export const EMPLOYMENT_FIELDS: [string, string | string[]][] = [
  ['Employee ID', 'employmentId'], ['Designation', ['jobTitle', 'designation']], ['Department', 'department'],
  ['Location', 'location'], ['Joining Date', ['joiningDate', 'startDate']], ['Joining CTC', ['joiningCtc', 'joiningCTC']],
  ['Bank Name', 'bankName'], ['Account No', 'accountNo'], ['IFSC Code', 'ifscCode'],
];
