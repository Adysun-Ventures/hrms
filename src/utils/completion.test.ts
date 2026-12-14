import { describe, expect, it } from 'vitest';
import { fieldCompletion, salaryCompletion } from '@/utils/completion';

describe('completion', () => {
  it('scores fields with nested paths and alternatives', () => {
    const c = fieldCompletion({ name: 'A', g: { d: 'BE' }, ctc: 0, t: ' ' }, [
      ['Name', 'name'], ['Deg', 'g.d'], ['CTC', 'ctc'], ['Title', ['t', 'name']], ['X', 'x'],
    ]);
    expect(c).toEqual({ pct: 60, done: 3, total: 5, missing: [{ label: 'CTC', key: 'ctc' }, { label: 'X', key: 'x' }] });
  });

  it('counts paid vs missing salary months, ignoring the current month', () => {
    const c = salaryCompletion([{ joiningDate: '2026-08-01' }], [{ year: '2026', month: '9' }], new Date(2026, 10, 15));
    expect(c.done).toBe(1);
    expect(c.total).toBe(3); // Aug, Sep, Oct; Nov pending
    expect(c.pct).toBe(33);
    expect(c.missing.map((m) => m.key)).toEqual(['2026-8', '2026-10']);
  });

  it('is 0% with nothing to score', () => {
    expect(fieldCompletion(null, [['Name', 'name']]).pct).toBe(0);
    expect(salaryCompletion([], []).pct).toBe(0);
  });
});
