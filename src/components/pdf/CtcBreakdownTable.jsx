import React from 'react';
import { Text, View } from '@react-pdf/renderer';
import { offerLetterStyles } from '@/components/pdf/PDFStyles';

/* ---------------- TABLE ROW HELPERS ---------------- */
const Row = ({ label, m, a }) => (
  <View style={offerLetterStyles.tableRow}>
    <View style={[offerLetterStyles.tableCell, { flex: 4 }]}>
      <Text>{label}</Text>
    </View>
    <View style={[offerLetterStyles.tableCell, { flex: 3, textAlign: 'right' }]}>
      <Text>{m.toLocaleString('en-IN')}</Text>
    </View>
    <View style={[offerLetterStyles.tableCellLast, { flex: 3, textAlign: 'right' }]}>
      <Text>{a.toLocaleString('en-IN')}</Text>
    </View>
  </View>
);

/* Bold Row WITHOUT BG (for Gross & Net originally) */
const RowBold = ({ label, m, a }) => (
  <View style={offerLetterStyles.tableRow}>
    <View style={[offerLetterStyles.tableCellBold, { flex: 4 }]}>
      <Text>{label}</Text>
    </View>
    <View style={[offerLetterStyles.tableCellBold, { flex: 3, textAlign: 'right' }]}>
      <Text>{m.toLocaleString('en-IN')}</Text>
    </View>
    <View style={[offerLetterStyles.tableCellBoldLast, { flex: 3, textAlign: 'right' }]}>
      <Text>{a.toLocaleString('en-IN')}</Text>
    </View>
  </View>
);

/* Bold Row WITH GRAY BG (for Net Salary and Total CTC) */
const RowBoldGray = ({ label, m, a }) => (
  <View style={[offerLetterStyles.tableRow, { backgroundColor: '#e0e0e0' }]}>
    <View style={[offerLetterStyles.tableCellBold, { flex: 4 }]}>
      <Text>{label}</Text>
    </View>
    <View style={[offerLetterStyles.tableCellBold, { flex: 3, textAlign: 'right' }]}>
      <Text>{m.toLocaleString('en-IN')}</Text>
    </View>
    <View style={[offerLetterStyles.tableCellBoldLast, { flex: 3, textAlign: 'right' }]}>
      <Text>{a.toLocaleString('en-IN')}</Text>
    </View>
  </View>
);

const RowSectionHeader = ({ label }) => (
  <View style={offerLetterStyles.tableRow}>
    <View style={[offerLetterStyles.tableCellBold, { flex: 4 }]}>
      <Text>{label}</Text>
    </View>
    <View style={[offerLetterStyles.tableCellBold, { flex: 3 }]}>
      <Text> </Text>
    </View>
    <View style={[offerLetterStyles.tableCellBoldLast, { flex: 3 }]}>
      <Text> </Text>
    </View>
  </View>
);

const RowVariableAnnual = ({ label, annual }) => (
  <View style={offerLetterStyles.tableRow}>
    <View style={[offerLetterStyles.tableCell, { flex: 4 }]}>
      <Text>{label}</Text>
    </View>
    <View style={[offerLetterStyles.tableCell, { flex: 3 }]}>
      <Text> </Text>
    </View>
    <View style={[offerLetterStyles.tableCellLast, { flex: 3, textAlign: 'right' }]}>
      <Text>{annual.toLocaleString('en-IN')}</Text>
    </View>
  </View>
);

/**
 * CTC table from employment joining package (joiningCtc, joiningFixed/variable split).
 * Matches Add Employment: fixed = joiningCtc − joiningVariable (annual), Basic/HRA/Conv/Other from monthly fixed.
 */
export function computeCtcBreakdown(employment, enablePF) {
  const annualCTC = Number(employment?.joiningCtc ?? employment?.salary ?? 0);
  const variableAnnual = Math.round(Number(employment?.joiningVariablePay ?? 0));
  const fixedStored = Number(employment?.joiningFixedPay ?? 0);
  const fixedAnnual =
    fixedStored > 0 ? fixedStored : Math.max(0, annualCTC - variableAnnual);

  const monthlyFixed = fixedAnnual / 12;
  const basicM = Math.round(monthlyFixed * 0.5);
  const hraM = Math.round(basicM * 0.4);
  const conveyM = 2000;
  const otherOverride = employment?.joiningOtherAllowance;
  const otherM =
    otherOverride != null && otherOverride !== ''
      ? Math.round(Number(otherOverride))
      : Math.round(monthlyFixed - basicM - hraM - conveyM);

  const basicA = basicM * 12;
  const hraA = hraM * 12;
  const conveyA = conveyM * 12;
  const otherA = Math.max(0, fixedAnnual - basicA - hraA - conveyA);

  const grossM = basicM + hraM + conveyM + otherM;
  const grossA = basicA + hraA + conveyA + otherA;

  const ptM = 200;
  const ptA = 2500; // Maharashtra: 200 × 11 + 300 in February
  const pfBasisM = Math.min(basicM, 15000);
  const pfM = enablePF ? Math.round(pfBasisM * 0.12) : 0;
  const pfA = pfM * 12;

  const totalDedM = ptM + pfM;
  const totalDedA = ptA + pfA;

  const netM = grossM - totalDedM;
  const netA = grossA - totalDedA;

  const totalCtcM = Math.round(annualCTC / 12);
  const totalCtcA = annualCTC;

  return {
    basicM,
    basicA,
    hraM,
    hraA,
    conveyM,
    conveyA,
    otherM,
    otherA,
    grossM,
    grossA,
    ptM,
    ptA,
    pfM,
    pfA,
    totalDedM,
    totalDedA,
    netM,
    netA,
    variableAnnual,
    totalCtcM,
    totalCtcA,
  };
}


/** Offer-letter style "CTC Breakdown – Annual and Monthly" table + PF note (shared by offer and increment letters). */
export function CtcBreakdownTable({ ctc, enablePF }) {
  return (
    <>
      <Text style={{ fontSize: 12, fontWeight: 'bold', marginTop: 8, marginBottom: 4, textDecoration: 'underline' }}>
        CTC Breakdown – Annual and Monthly
      </Text>

      <View style={{ marginTop: 10 }}>
        <View style={offerLetterStyles.tableRow}>
          <View style={[offerLetterStyles.tableCellBold, { flex: 4, backgroundColor: "#e0e0e0" }]}>
            <Text>Component</Text>
          </View>
          <View style={[offerLetterStyles.tableCellBold, { flex: 3, backgroundColor: "#e0e0e0", textAlign: 'center' }]}>
            <Text>Monthly (₹)</Text>
          </View>
          <View style={[offerLetterStyles.tableCellBoldLast, { flex: 3, backgroundColor: "#e0e0e0", textAlign: 'center' }]}>
            <Text>Annual (₹)</Text>
          </View>
        </View>

        <Row label="Basic Salary" m={ctc.basicM} a={ctc.basicA} />
        <Row label="HRA" m={ctc.hraM} a={ctc.hraA} />
        <Row label="Conveyance Allowance" m={ctc.conveyM} a={ctc.conveyA} />
        <Row label="Other Allowances" m={ctc.otherM} a={ctc.otherA} />
        <RowBold label="Gross Salary" m={ctc.grossM} a={ctc.grossA} />
        <RowSectionHeader label="Deductions" />
        <Row label="Professional Tax" m={ctc.ptM} a={ctc.ptA} />
        {enablePF && (
          <Row label="Employee PF (12% of MIN(Basic, ₹15,000))" m={ctc.pfM} a={ctc.pfA} />
        )}
        <RowBold label="Total Deductions" m={ctc.totalDedM} a={ctc.totalDedA} />
        <RowBoldGray label="Net In-Hand Salary" m={ctc.netM} a={ctc.netA} />
        <RowSectionHeader label="Additional Benefits" />
        <RowVariableAnnual label="Ann. Perfr. Incentive (Variable)" annual={ctc.variableAnnual} />
        <RowBoldGray label="Total CTC" m={ctc.totalCtcM} a={ctc.totalCtcA} />

        <Text style={{ marginTop: 8, fontSize: 10 }}>
          {enablePF ? (
            'Note: Provident Fund (PF) is included in deductions as shown above.'
          ) : (
            <>
              Note: There is currently{' '}
              <Text style={{ fontWeight: 'bold' }}>no deduction for Provident Fund (PF)</Text>
              .
            </>
          )}
        </Text>
      </View>
    </>
  );
}
