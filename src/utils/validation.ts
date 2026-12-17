// Shared react-hook-form rules for optional text fields (blank passes; `required` is added per form).
const text = (max: number) => ({
  validate: (v?: string) => !v || v.trim().length >= 2 || 'Enter at least 2 characters',
  maxLength: { value: max, message: `Max ${max} characters` },
});

export const V = {
  text50: text(50),
  text100: text(100),
  address: text(250),
  drivingLicense: {
    pattern: { value: /^[A-Z]{2}[0-9A-Z -]{8,18}$/i, message: 'Enter a valid licence no.' },
  },
  voterID: {
    pattern: { value: /^[A-Z]{3}[0-9]{7}$/i, message: 'Enter a valid voter ID (e.g. ABC1234567)' },
  },
  marks: {
    validate: (v?: string) =>
      !v ||
      (/^\d{1,3}(\.\d{1,2})?\s*(%|cgpa)?$/i.test(v.trim()) && parseFloat(v) <= 100) ||
      'Enter marks like 75 or 8.5',
  },
  grade: {
    pattern: { value: /^[A-Za-z+\- ]{1,20}$/, message: 'Enter a valid grade (e.g. A+)' },
  },
  letters: {
    pattern: { value: /^[A-Za-z ]{2,30}$/, message: 'Use letters only' },
  },
};
