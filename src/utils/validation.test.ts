import { describe, expect, it } from 'vitest';
import { V } from './validation';

describe('V rules', () => {
  it('marks', () => {
    for (const ok of ['', '75', '75%', '8.5', '8.5 CGPA', '100']) expect(V.marks.validate(ok)).toBe(true);
    for (const bad of ['abc', '101', '75.555']) expect(V.marks.validate(bad)).not.toBe(true);
  });
  it('patterns', () => {
    expect(V.voterID.pattern.value.test('ABC1234567')).toBe(true);
    expect(V.voterID.pattern.value.test('AB123')).toBe(false);
    expect(V.drivingLicense.pattern.value.test('MH1220110012345')).toBe(true);
    expect(V.drivingLicense.pattern.value.test('12')).toBe(false);
    expect(V.text100.validate('A')).not.toBe(true);
    expect(V.text100.validate('')).toBe(true);
  });
});
