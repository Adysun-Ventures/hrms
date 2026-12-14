import { describe, expect, it } from 'vitest';
import { parseQuickFill } from '@/utils/quickFill';

describe('parseQuickFill', () => {
  it('extracts all fields incl. multi-line address and normalises values', () => {
    const r = parseQuickFill(`* Full Name: Rahul Patil
* Date of Birth: 05/03/1995
* Home Town - Satara
* Mobile No.: +91 98765 43210
* Email ID: Rahul@Example.com
* Current Address: Flat 4, Shivaji Nagar
Pune 411005
* Permanent Address: At Post Wai, Satara
* Aadhar Card Num: 1234 5678 9012
* PAN Card Num: abcde 1234f`);
    expect(r).toEqual({
      name: 'Rahul Patil',
      dateOfBirth: '1995-03-05',
      homeTown: 'Satara',
      phone: '9876543210',
      email: 'rahul@example.com',
      currentAddress: 'Flat 4, Shivaji Nagar, Pune 411005',
      permanentAddress: 'At Post Wai, Satara',
      aadharCard: '123456789012',
      panCard: 'ABCDE1234F',
    });
  });

  it('handles text dates and drops invalid ones', () => {
    expect(parseQuickFill('DOB: 12 March 1990').dateOfBirth).toBe('1990-03-12');
    expect(parseQuickFill('DOB: 31/02/1990').dateOfBirth).toBeUndefined();
  });
});

describe('QUICK_FILL_TEMPLATE', () => {
  it('round-trips through the parser once filled', async () => {
    const { QUICK_FILL_TEMPLATE } = await import('@/utils/quickFill');
    const filled = QUICK_FILL_TEMPLATE.replace('Full Name:', 'Full Name: A B').replace('(dd/mm/yyyy):', '(dd/mm/yyyy): 01/02/2000');
    expect(parseQuickFill(filled)).toEqual({ name: 'A B', dateOfBirth: '2000-02-01' });
  });
});
