
import React, { useState, useEffect } from 'react';
import { FiChevronDown, FiDownload, FiX } from 'react-icons/fi';
import TableHeader from '@/components/ui/TableHeader';
import { Combobox } from '@headlessui/react'
import {
  Document,
  Page,
  PDFDownloadLink,
  PDFViewer,
  Text,
  View,
  Image,
} from '@react-pdf/renderer';
import { useAuth } from '@/context/AuthContext';
import { formatDateToDayMonYear } from '@/utils/documentUtils';

import { fetchDocEmployees, fetchDocEmployments, employmentMapBy } from '@/utils/document';
import toast, { Toaster } from 'react-hot-toast';
import { offerLetterStyles } from '@/components/pdf/PDFStyles';
import { CtcBreakdownTable, computeCtcBreakdown } from '@/components/pdf/CtcBreakdownTable';
import GlobalPDFHeader from '@/components/components/docComponents/docHeader';
import GlobalPDFFooter from '@/components/components/docComponents/docFooter';
import { BODY_FONT_FAMILY, ensureDocumentFonts } from '@/components/pdf/documentFont';

/* ---------------- HARD-CODED COMPANY & HR ---------------- */
const COMPANY_DATA = {
  name: 'ADYSUN VENTURES PVT. LTD.',
  contact: '9579537523 | hr@adysunventures.com | AdysunVentures.com',
  address:
    'S no 47, Workplex, Pune-Satara Rd, Opp City Pride Theater, Near Bhapkar petrol pump, Pune, Maharashtra - 411009',
  hrName: 'Prachi Jadhav',
  hrDesignation: 'Head - HR Department',
  hrEmail: 'hr@adysunventures.com',
  logo: '/assets/adysunventures_logo.png',
  signature: '/assets/hr-sign.png'
};
ensureDocumentFonts();

/* ---------------- WATERMARK COMPONENT ---------------- */
const Watermark = ({ logoSrc }) => {
  return null;
};

const balancedStyles = {
  sectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    marginTop: 8,
    marginBottom: 4,
    textDecoration: 'underline',
  },
  bulletList: {
    marginLeft: 22,
    marginBottom: 8,
  },
  bullet: {
    fontSize: 11,
    lineHeight: 1.4,
    marginBottom: 2,
  }
};

function normalizeJoiningToIso(value) {
  if (!value) return '';
  const s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

const MONTH_OPTIONS = [
  { value: "01", label: "Jan" },
  { value: "02", label: "Feb" },
  { value: "03", label: "Mar" },
  { value: "04", label: "Apr" },
  { value: "05", label: "May" },
  { value: "06", label: "Jun" },
  { value: "07", label: "Jul" },
  { value: "08", label: "Aug" },
  { value: "09", label: "Sep" },
  { value: "10", label: "Oct" },
  { value: "11", label: "Nov" },
  { value: "12", label: "Dec" },
];

const DateDropdown = ({ value, onChange }) => {
  const [initialYear = "", initialMonth = "", initialDay = ""] =
    value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split("-") : ["", "", ""];
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [day, setDay] = useState(initialDay);

  const nowYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 21 }, (_, i) => String(nowYear - 10 + i));
  const getDaysInMonth = (y, m) => {
    if (!y || !m) return 31;
    return new Date(Number(y), Number(m), 0).getDate();
  };
  const maxDays = getDaysInMonth(year, month);
  const dayOptions = Array.from({ length: maxDays }, (_, i) => String(i + 1).padStart(2, "0"));

  useEffect(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, d] = value.split("-");
      setYear(y);
      setMonth(m);
      setDay(d);
    }
  }, [value]);

  useEffect(() => {
    if (day && Number(day) > maxDays) setDay("");
  }, [day, maxDays, month, year]);

  const emitIfComplete = (nextYear, nextMonth, nextDay) => {
    if (nextYear && nextMonth && nextDay) onChange(`${nextYear}-${nextMonth}-${nextDay}`);
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      <select
        className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
        value={day}
        disabled={!month || !year}
        onChange={(e) => {
          const nextDay = e.target.value;
          setDay(nextDay);
          emitIfComplete(year, month, nextDay);
        }}
      >
        <option value="">{!month || !year ? "Select Mon/Year" : "DD"}</option>
        {dayOptions.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
      <select
        className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
        value={month}
        onChange={(e) => {
          const nextMonth = e.target.value;
          setMonth(nextMonth);
          setDay("");
          emitIfComplete(year, nextMonth, day);
        }}
      >
        <option value="">Mon</option>
        {MONTH_OPTIONS.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </select>
      <select
        className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
        value={year}
        onChange={(e) => {
          const nextYear = e.target.value;
          setYear(nextYear);
          setDay("");
          emitIfComplete(nextYear, month, day);
        }}
      >
        <option value="">YYYY</option>
        {yearOptions.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
};

const compactStyles = {
  sectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    marginTop: 10,
    marginBottom: 6,
    textDecoration: 'underline',
  },
  paragraph: {
    fontSize: 12,
    lineHeight: 1.5,
    marginBottom: 8,
  },
  bulletList: {
    marginLeft: 22,
    marginBottom: 8,
  },
  bullet: {
    fontSize: 11,
    lineHeight: 1.4,
    marginBottom: 2,
  }
};

/* ---------------- PDF DOCUMENT COMPONENT ---------------- */
const OfferLetterPDF = ({
  employee,
  employment,
  enablePF,
  designationOverride,
  documentGenerateDate,
  effectiveDate,
  employeeSignPlace,
}) => {
  if (!employee || !employment) {
    return (
      <Document>
        <Page><Text>No Data Available</Text></Page>
      </Document>
    );
  }

  const name = employee?.name || '';
  const rawAddress = employee?.currentAddress || employee?.permanentAddress || '';
  const fullAddress = rawAddress ? rawAddress.split(/[,;\n]+/).map(v => v.trim()).filter(Boolean) : [];
  const shortAddress = fullAddress.slice(-2);

  const designation =
    (designationOverride || '').trim() ||
    employment?.jobTitle ||
    employment?.designation ||
    '';
  const joiningRaw = employment?.joiningDate || employment?.startDate || '';
  const joiningIso = normalizeJoiningToIso(joiningRaw);
  const joiningDateFormatted = joiningIso
    ? formatDateToDayMonYear(joiningIso)
    : joiningRaw || '—';
  const effectiveIso =
    effectiveDate && /^\d{4}-\d{2}-\d{2}$/.test(String(effectiveDate).trim())
      ? String(effectiveDate).trim()
      : joiningIso;
  const effectiveDateFormatted = effectiveIso
    ? formatDateToDayMonYear(effectiveIso)
    : joiningDateFormatted;
  const letterDate = (documentGenerateDate && /^\d{4}-\d{2}-\d{2}$/.test(documentGenerateDate))
    ? formatDateToDayMonYear(documentGenerateDate)
    : formatDateToDayMonYear(new Date());

  const signPlace = employeeSignPlace || employment?.location || '';

  const ctc = computeCtcBreakdown(employment, enablePF);

  const toTitleCase = (str) => {
  return str
    ?.toLowerCase()
    .split(" ")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};


 return (
  <Document>

    {/* ---------------- PAGE 1 ---------------- */}
    <Page
      size="A4"
      style={{
        ...offerLetterStyles.page,
        paddingTop: 35,
        paddingRight: 35,
        paddingBottom: 35,
        paddingLeft: 35,
        fontFamily: BODY_FONT_FAMILY,
        fontSize: 10,
        lineHeight: 1.45
      }}
    >
      <Watermark logoSrc={COMPANY_DATA.logo} />
      <GlobalPDFHeader />

      <View style={{ borderBottom: "1px solid #000", marginBottom: 8 }} />

      <Text style={{ marginBottom: 14 }}>
        <Text style={{ fontWeight: "bold" }}>Date: </Text>{letterDate}
      </Text>

      <View style={{ marginBottom: 14 }}>
        <Text style={{ fontWeight: "bold" }}>{toTitleCase(name)}</Text>
        {shortAddress.map((line, i) => (
          <Text key={i}>{line}</Text>
        ))}
      </View>

      <Text
        style={{
          fontSize: 12,
          fontWeight: "bold",
          marginBottom: 16,
          textDecoration: "underline",
          textAlign: "center"
        }}
      >
        Offer Letter 
      </Text>

      <Text style={{ marginBottom: 12 }}>
        Dear <Text style={{ fontWeight: "bold" }}>{toTitleCase(name)}</Text>,
      </Text>

      <Text style={{ marginBottom: 12 }}>
        We are pleased to extend an employment opportunity with{" "}
        <Text style={{ fontWeight: "bold" }}>{COMPANY_DATA.name}</Text>. This appointment
        signifies the beginning of a professional engagement rooted in{" "}
        <Text >values, responsibility,
        and mutual growth</Text>. We take pride in fostering an environment that
        encourages <Text >discipline, structured learning,
        accountability</Text> and a{" "}
        <Text >results-driven work ethic</Text>.
      </Text>

      <Text style={{ marginBottom: 12 }}>
        You are hereby appointed to the position of{' '}
        <Text style={{ fontWeight: 'bold' }}>{designation}</Text> effective from{' '}
        <Text style={{ fontWeight: 'bold' }}>{effectiveDateFormatted}</Text>. You are expected to
        demonstrate professional conduct, punctuality and adhere to organizational policies at all
        times. This appointment will be considered null and void if you fail to commence duties
        on or before your joining date.
        {/* <Text style={{ fontWeight: 'bold' }}>{joiningDateFormatted}</Text>. */}
      </Text>

      <Text>
        At <Text style={{ fontWeight: "bold" }}>{COMPANY_DATA.name}</Text>, we believe that{" "}
        <Text >structured operations, ethical practices,
        and transparent communication</Text> contribute to a high-performance culture.
        Your role will require alignment with organizational objectives and a
        commitment to producing measurable outcomes.
      </Text>
    <GlobalPDFFooter />
    </Page>

    {/* ---------------- PAGE 2 ---------------- */}
    <Page
      size="A4"
      style={{
        ...offerLetterStyles.page,
        paddingTop: 35,
        paddingRight: 35,
        paddingLeft: 35,
        fontFamily: BODY_FONT_FAMILY,
        fontSize: 10,
      }}
    >
      <Watermark logoSrc={COMPANY_DATA.logo} />
      <GlobalPDFHeader />

      <View style={{ borderBottom: "1px solid #000", marginBottom: 8 }} />
      

      <Text style={compactStyles.sectionTitle}>Role & Performance Expectations</Text>
      <Text style={compactStyles.paragraph}>
        Your role will require consistent delivery of assigned responsibilities within
        stipulated timelines, collaboration with internal teams, adaptability to
        operational requirements, and maintenance of professional conduct within the
        workplace. Performance evaluations may be conducted periodically to review
        progress and contribution to the organization.
      </Text>

      <Text style={compactStyles.sectionTitle}>Company Conduct & Compliance</Text>
      <Text style={compactStyles.paragraph}>
        The organization expects all employees to comply with corporate policies,
        regulatory guidelines, and statutory norms. Misconduct, violation of policies,
        or breach of confidentiality may lead to disciplinary action or termination
        of employment.
      </Text>

      <Text style={compactStyles.sectionTitle}>Confidentiality & Data Protection</Text>
      <View style={compactStyles.bulletList}>
        <Text style={compactStyles.bullet}>• All company data and intellectual assets must be safeguarded.</Text>
        <Text style={compactStyles.bullet}>• No confidential information may be disclosed without approval.</Text>
        <Text style={compactStyles.bullet}>• All records are considered property of the organization.</Text>
      </View>

      <Text style={compactStyles.sectionTitle}>Code of Conduct</Text>
      <View style={compactStyles.bulletList}>
        <Text style={compactStyles.bullet}>• Maintain respectful communication with peers and management.</Text>
        <Text style={compactStyles.bullet}>• Adhere to attendance and leave requirements.</Text>
        <Text style={compactStyles.bullet}>• Use company resources responsibly and professionally.</Text>
      </View>
      <View style={{ marginBottom: 20 }} />
    <GlobalPDFFooter />
    </Page>

    {/* ---------------- PAGE 3 ---------------- */}
    <Page
      size="A4"
      style={{
        ...offerLetterStyles.page,
        paddingTop: 35,
        paddingRight: 35,
        paddingLeft: 35,
        fontFamily: BODY_FONT_FAMILY,
        fontSize: 10
      }}
    >
      <Watermark logoSrc={COMPANY_DATA.logo} />
      <GlobalPDFHeader />

      <View style={{ borderBottom: "1px solid #000", marginBottom: 8 }} />

      <Text style={balancedStyles.sectionTitle}>General Terms</Text>
      <View style={balancedStyles.bulletList}>
        <Text style={balancedStyles.bullet}>• Official communication shall occur via registered email or written correspondence.</Text>
        <Text style={balancedStyles.bullet}>• Leaves shall be governed under HR policy and statutory norms where applicable.</Text>
        <Text style={balancedStyles.bullet}>• Gross misconduct may lead to immediate termination without prior notice.</Text>
        <Text style={balancedStyles.bullet}>• The company may revise policies, structure, or compensation based on operational requirements.</Text>
      </View>

      <Text style={balancedStyles.sectionTitle}>Probation & Confirmation</Text>
      <View style={balancedStyles.bulletList}>
        <Text style={balancedStyles.bullet}>• Employment shall initially be under a probation period of 3 months.</Text>
        <Text style={balancedStyles.bullet}>• Successful completion of probation shall be followed by confirmation in writing.</Text>
        <Text style={balancedStyles.bullet}>• Lack of performance or misconduct may lead to extension or termination.</Text>
      </View>

      <Text style={balancedStyles.sectionTitle}>Jurisdiction</Text>
      <View style={balancedStyles.bulletList}>
        <Text style={balancedStyles.bullet}>• This employment shall be governed under the laws applicable within India.</Text>
        <Text style={balancedStyles.bullet}>• Any dispute shall be addressed under competent court jurisdiction.</Text>
      </View>
    <GlobalPDFFooter />
    </Page>

    {/* ---------------- PAGE 4 (CTC PAGE — UNTOUCHED LOGIC) ---------------- */}
    <Page
      size="A4"
      style={{
        ...offerLetterStyles.page,
        paddingTop: 35,
        paddingRight: 35,
        paddingLeft: 35,
        fontFamily: BODY_FONT_FAMILY,
        fontSize: 10
      }}
    >
      <Watermark logoSrc={COMPANY_DATA.logo} />
      <GlobalPDFHeader />

      <View style={{ borderBottom: "1px solid #000", marginBottom: 8 }} />

      <CtcBreakdownTable ctc={ctc} enablePF={enablePF} />

      <View>

        <View style={{ borderBottom: "1px solid #000", marginVertical: 8 }} />

        <Text style={{ fontSize: 12, fontWeight: "bold", marginBottom: 6, textDecoration: "underline" }}>
          Acknowledgement and Acceptance
        </Text>

        <Text style={{ fontSize: 10, lineHeight: 1.4, marginBottom: 10 }}>
          I hereby acknowledge that I have read, understood, and agreed to the terms and conditions outlined in this appointment letter.
          I accept the offer of employment with Adysun Ventures Private Limited.
        </Text>

        <View style={{ marginTop: 4 }}>
          <Text style={{ fontSize: 10, marginBottom: 4 }}>
            Candidate Name: <Text style={{ fontWeight: "bold" }}>{toTitleCase(name)}</Text>
          </Text>
          <Text style={{ fontSize: 10, marginBottom: 12 }}>
            Signature: ________________________________
          </Text>
          <Text style={{ fontSize: 10, marginBottom: 12 }}>
            Date: {letterDate}
          </Text>
          <Text style={{ fontSize: 10, marginBottom: 12 }}>
            Place: {signPlace || '-'}
          </Text>
        </View>

        <View style={{ marginTop: 18, alignItems: "flex-end" }}>
          {COMPANY_DATA.signature && (
            <Image src={COMPANY_DATA.signature} style={{ width: 120, height: 60, marginBottom: 2 }} />
          )}
          <Text style={{ fontSize: 10, fontWeight: "bold" }}>{COMPANY_DATA.hrName}</Text>
          <Text style={{ fontSize: 10 }}>{COMPANY_DATA.hrDesignation}</Text>
          <Text style={{ fontSize: 10 }}>{COMPANY_DATA.hrEmail}</Text>
        </View>
      </View>
      <GlobalPDFFooter />
    </Page>

  </Document>
);

};

/* ---------------- MAIN COMPONENT ---------------- */
function OfferLetterV2() {
  const { currentUserData } = useAuth();
  const isEmployeeUser = currentUserData?.userType === 'employee';
  const selfEmployeeId = isEmployeeUser ? currentUserData?.id : null;

  const [candidates, setCandidates] = useState([]);
  const [employments, setEmployments] = useState({});
  const [employee, setEmployee] = useState(null);
  const [employment, setEmployment] = useState(null);
  const [showPDF, setShowPDF] = useState(false);
  const [enablePF, setEnablePF] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [designationOverride, setDesignationOverride] = useState("");
  const [documentGenerateDate, setDocumentGenerateDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [effectiveDate, setEffectiveDate] = useState('');
  const [employeeSignPlace, setEmployeeSignPlace] = useState("");
  



  const [, setPdfKey] = useState(0);

  useEffect(() => { fetchEmployees(); }, [selfEmployeeId]);

  const getAutoDesignation = (employmentRow) => {
    if (!employmentRow) return '';
    return String(
      employmentRow?.joiningDesignation || employmentRow?.jobTitle || employmentRow?.designation || ''
    ).trim();
  };

  const fetchEmployees = async () => {
    const visibleList = await fetchDocEmployees(selfEmployeeId);
    setCandidates(visibleList);

    // Earliest employment carries the joining designation.
    const map = employmentMapBy(await fetchDocEmployments(selfEmployeeId), 'earliest');
    setEmployments(map);

    if (selfEmployeeId && visibleList.length > 0) {
      const selfEmp = visibleList[0];
      const nextEmployment = map[selfEmp.id] || null;
      setEmployee(selfEmp);
      setEmployment(nextEmployment);
      setDesignationOverride(getAutoDesignation(nextEmployment));
      setEmployeeSignPlace(nextEmployment?.location || '');
      const joiningDateForDoc = normalizeDateForInput(
        nextEmployment?.joiningDate || nextEmployment?.startDate || ''
      );
      if (joiningDateForDoc) {
        setDocumentGenerateDate(joiningDateForDoc);
        setEffectiveDate(joiningDateForDoc);
      } else {
        setEffectiveDate('');
      }
      setPdfKey((k) => k + 1);
    }
  };


  const normalizeDateForInput = (value) => {
    if (!value) return '';
    const s = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString().slice(0, 10);
  };


  useEffect(() => { setPdfKey(k => k + 1); }, [enablePF]);

  const canGenerate = Boolean(employee);

  const placeOptions = Array.from(
    new Set(["Pune", "Mumbai", employment?.location].filter(Boolean))
  );

  return (
    <div className="w-full pt-6">
      <Toaster position="top-center" />

      <div className="bg-white rounded-lg shadow-lg mb-8">
        <TableHeader
          title="Offer Letter"
          backButton={{
            href: isEmployeeUser ? '/employee/documents' : '/dashboard/documents',
            label: 'Back',
          }}
          searchValue=""
          onSearchChange={() => {}}
          showStats={false}
          showSearch={false}
          showFilter={false}
          headerClassName="px-8 pt-8 mb-0"
          actionButtons={[
            {
              label: 'Generate',
              icon: <FiDownload size={18} />,
              variant: 'success',
              disabled: !canGenerate,
              onClick: () => {
                if (!employee) return toast.error('Employee is required');
                setShowPDF(true);
                setPdfKey((k) => k + 1);
              },
            },
          ]}
        />
<div className="-mx-8 border-t border-gray-200 my-4"></div>
        <div className="px-8 pb-4 mt-6">
          <div>
          
            {/* <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2"> */}
              {/* <span className="w-1 h-6 bg-blue-600 rounded"></span> */}
            {/* </h2> */}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">

{!isEmployeeUser && (
<div>
  <label className="block text-sm font-medium text-gray-700 mb-1">
    Employee <span className="text-red-500">*</span>
  </label>

  <Combobox
  value={employee}
  by="id"
  onChange={(next) => {
    const emp = next || null;
    setEmployee(emp);
    const activeEmployment = employments[emp?.id] || null;
    setEmployment(activeEmployment);
    setSearchTerm('');
    setDesignationOverride(getAutoDesignation(activeEmployment));
    setEmployeeSignPlace(activeEmployment?.location || '');
    const joiningDateForDoc = normalizeDateForInput(
      activeEmployment?.joiningDate || activeEmployment?.startDate || ''
    );
    setDocumentGenerateDate(joiningDateForDoc || new Date().toISOString().slice(0, 10));
    setEffectiveDate(joiningDateForDoc || '');
  }}
>
  {({ open }) => {
    const selectedNames = employee?.name || '';

    return (
      <div className="relative">
        <div className="relative">
          <Combobox.Input
            className="w-full p-2 pr-20 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            placeholder="Select employee..."
            value={open ? searchTerm : selectedNames}
            onChange={(event) => setSearchTerm(event.target.value)}
            onFocus={() => {
              setSearchTerm('');
            }}
          />

          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <Combobox.Button
              type="button"
              className="p-1 rounded text-gray-500 hover:text-gray-700 hover:bg-gray-100"
              aria-label="Toggle employee dropdown"
              title="Toggle"
            >
              <FiChevronDown className="w-4 h-4" />
            </Combobox.Button>
          </div>
        </div>
    {(employee || searchTerm) && (
      <button
        type="button"
        onClick={() => {
          setEmployee(null);
          setEmployment(null);
          setSearchTerm('');
          setShowPDF(false);
          setDesignationOverride('');
          setEmployeeSignPlace('');
          setDocumentGenerateDate(new Date().toISOString().slice(0, 10));
          setEffectiveDate('');
        }}
        className="absolute right-10 top-1/2 -translate-y-1/2 p-1 rounded text-gray-500 hover:text-gray-700 hover:bg-gray-100"
        aria-label="Clear employee selection"
        title="Clear"
      >
        <FiX className="w-4 h-4" />
      </button>
    )}

    <Combobox.Options className="absolute z-10 w-full bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto mt-1">
      {candidates
        .filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()))
        .map(emp => (
          <Combobox.Option
            key={emp.id}
            value={emp}
            className={({ focus }) =>
              `cursor-pointer px-3 py-2 flex items-center justify-between gap-2 ${
                focus ? 'bg-blue-600 text-white' : 'bg-white text-gray-900'
              }`
            }
          >
            <span className="flex-1 truncate">{emp.name}</span>
          </Combobox.Option>
        ))}

      {candidates.filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase())).length === 0 && (
        <div className="px-3 py-2 text-gray-500 italic">
          No results found
        </div>
      )}
    </Combobox.Options>
      </div>
    );
  }}
</Combobox>
</div>
)}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Designation
                </label>
                <input
                  type="text"
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  value={designationOverride}
                  onChange={(e) => setDesignationOverride(e.target.value)}
                  placeholder="Enter designation"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Document Generate Date
                </label>
                <DateDropdown value={documentGenerateDate} onChange={setDocumentGenerateDate} />
                <button
                  type="button"
                  onClick={() => {
                    const joiningDateForDoc = normalizeDateForInput(
                      employment?.joiningDate || employment?.startDate || ''
                    );
                    if (!joiningDateForDoc) {
                      toast.error('Joining date is not available for selected employee');
                      return;
                    }
                    setDocumentGenerateDate(joiningDateForDoc);
                  }}
                  className="mt-2 text-sm text-blue-600 hover:text-blue-700 underline"
                >
                  Joining Date
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Effective date
                </label>
                <DateDropdown value={effectiveDate} onChange={setEffectiveDate} />
                <button
                  type="button"
                  onClick={() => {
                    const joiningDateForDoc = normalizeDateForInput(
                      employment?.joiningDate || employment?.startDate || ''
                    );
                    if (!joiningDateForDoc) {
                      toast.error('Joining date is not available for selected employee');
                      return;
                    }
                    setEffectiveDate(joiningDateForDoc);
                  }}
                  className="mt-2 text-sm text-blue-600 hover:text-blue-700 underline"
                >
                  Same as joining date
                </button>
                {/* <p className="mt-1 text-xs text-slate-500">
                  In the PDF, the joining date is a hyperlink (opens Google Calendar with that date).
                </p> */}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Place
                </label>
                <select
                  value={employeeSignPlace}
                  onChange={(e) => setEmployeeSignPlace(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Place</option>
                  {placeOptions
                    .filter(Boolean)
                    .map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  PF
                </label>
                <div className="w-full p-2 border border-gray-300 rounded-md bg-white flex items-center gap-2">
                  <input
                    id="enable-pf"
                    type="checkbox"
                    checked={enablePF}
                    onChange={(e) => setEnablePF(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <label htmlFor="enable-pf" className="text-sm text-gray-700">
                    Enable PF (12% of Basic)
                  </label>
                </div>
              </div>

              <div></div>
            </div>
          </div>
          <div className="-mx-8 border-t border-gray-200 my-4"></div>
         

          <div className="px-0 pt-0 flex items-center justify-between mt-4">
            <button
              type="button"
              onClick={() => window.history.back()}
              className="inline-flex items-center gap-2 px-6 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              <FiX size={16} />
              Cancel
            </button>

            <button
              type="button"
              disabled={!canGenerate}
              onClick={() => {
                if (!employee) return toast.error('Employee is required');
                setShowPDF(true);
                setPdfKey(k => k + 1);
              }}
              className={`flex items-center px-6 py-2.5 rounded-md shadow hover:shadow-md transition ${
                canGenerate
                  ? 'bg-green-600 text-white hover:bg-green-700 active:bg-green-800'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              <FiDownload size={18} className="mr-2" />
              Generate
            </button>
          </div>
        </div>
      </div>

      {showPDF && employee && employment && (
        <div className="bg-white rounded-lg shadow-lg p-4 mb-8">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-bold text-gray-800">PDF Preview</h3>

            <div className="flex items-center gap-2">
              <PDFDownloadLink
                key={Date.now()}
                document={
                  <OfferLetterPDF
                    employee={employee}
                    employment={employment}
                    enablePF={enablePF}
                    designationOverride={designationOverride}
                    documentGenerateDate={documentGenerateDate}
                    effectiveDate={effectiveDate}
                    employeeSignPlace={employeeSignPlace}
                  />
                }
                fileName={`OfferLetter_${employee.name}.pdf`}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                <FiDownload size={18} className="shrink-0" aria-hidden />
                Download PDF
              </PDFDownloadLink>
            </div>
          </div>

          <div className="border rounded-lg" style={{ height: '80vh' }}>
            <PDFViewer
              key={Date.now()}
              width="100%"
              height="100%"
            >
              <OfferLetterPDF
                employee={employee}
                employment={employment}
                enablePF={enablePF}
                designationOverride={designationOverride}
                documentGenerateDate={documentGenerateDate}
                effectiveDate={effectiveDate}
                employeeSignPlace={employeeSignPlace}
              />
            </PDFViewer>
            <div className="-mx-4 sm:-mx-6 md:-mx-8 border-t border-gray-200 my-4"></div>
          </div>
        </div>
      )}
    </div>
  );
}

export default OfferLetterV2;
