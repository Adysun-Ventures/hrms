
import React, { useState, useEffect } from "react";
import { FiDownload, FiX } from "react-icons/fi";
import TableHeader from "@/components/ui/TableHeader";

import {
  Document,
  Page,
  PDFDownloadLink,
  PDFViewer,
  Text,
  View,
  Image
} from "@react-pdf/renderer";

import { fetchDocEmployees, fetchDocEmploymentsFor } from '@/utils/document';
import toast, { Toaster } from "react-hot-toast";
import { Combobox } from "@headlessui/react";
import { useAuth } from "@/context/AuthContext";
import GlobalPDFFooter from "@/components/components/docComponents/docFooter";
import GlobalPDFHeader from "@/components/components/docComponents/docHeader";
import { formatDateToDayMonYear } from "@/utils/documentUtils";
import { offerLetterStyles } from "@/components/pdf/PDFStyles";
import { CtcBreakdownTable, computeCtcBreakdown } from "@/components/pdf/CtcBreakdownTable";
import { BODY_FONT_FAMILY, ensureDocumentFonts } from "@/components/pdf/documentFont";

ensureDocumentFonts();

/* ---------------- COMPANY DATA ---------------- */
const COMPANY_DATA = {
  name: "ADYSUN VENTURES PVT. LTD.",
  contact: "9579537523 | hr@adysunventures.com | AdysunVentures.com",
  address:
    "S no 47, Workplex, Pune-Satara Rd, Opp City Pride Theater, Near Bhapkar petrol pump, Pune, Maharashtra - 411009",
  hrName: "Prachi Jadhav",
  hrDesignation: "Head - HR Department",
  hrEmail: "hr@adysunventures.com",
  logo: "/assets/adysunventures_logo.png",
  signature: "/assets/hr-sign.png"
};

const Watermark = ({ logoSrc }) => null;

const formatDate = (d) => formatDateToDayMonYear(d) || "";
const toTitleCase = (str) => {
  return str
    ?.toLowerCase()
    .split(" ")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const normalizeDateForInput = (value) => {
  if (!value) return "";
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    return "";
  }
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return "";
};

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
        className="w-full p-2 border rounded-md"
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
        className="w-full p-2 border rounded-md"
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
        className="w-full p-2 border rounded-md"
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


const toDateMs = (value) => {
  if (!value) return 0;
  const d = typeof value?.toDate === "function" ? value.toDate() : new Date(value);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
};

/** Latest dated increment with a CTC (the employee's current revised package), or null. */
export const getLatestIncrement = (employment) =>
  (Array.isArray(employment?.increments) ? employment.increments : [])
    .filter((inc) => toDateMs(inc?.incrementDate) && Number(inc?.incrementedCtc) > 0)
    .sort((a, b) => toDateMs(b.incrementDate) - toDateMs(a.incrementDate))[0] || null;

/* ---------------- PDF COMPONENT ---------------- */
const AppraisalLetterPDF = ({
  employee,
  currentCTC,
  revisedCTC,
  effectiveDate,
  documentGenerateDate,
  signPlace,
  oldDesignation,
  newDesignation,
  variablePay,
  enablePF
}) => {
  const employeeName = employee?.name || "";
  const shortName = employeeName.split(" ")[0];
  const formattedCurrent = Number(currentCTC).toLocaleString("en-IN");
  const formattedRevised = Number(revisedCTC).toLocaleString("en-IN");
  const formattedEffective = formatDate(effectiveDate);
  const today = formatDate(documentGenerateDate || new Date());
  const ctc = computeCtcBreakdown({ joiningCtc: revisedCTC, joiningVariablePay: variablePay }, enablePF);
  

  return (
    <Document>
      <Page
        size="A4"
        style={{ padding: 35, fontSize: 10, lineHeight: 1.45, position: "relative" }}
      >
        <Watermark logoSrc={COMPANY_DATA.logo} />

        {/* HEADER */}
        {/* <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 12 }}>
          <View>
            <Text style={{ fontSize: 18, fontWeight: "bold", color: "#d42626" }}>
              {COMPANY_DATA.name}
            </Text>
            <Text style={{ fontSize: 11, marginTop: 4 }}>{COMPANY_DATA.contact}</Text>
            {(() => {
              const parts = COMPANY_DATA.address.split(/[,;\n]+/).map(v => v.trim());
              const mid = Math.ceil(parts.length / 2);
              return (
                <>
                  <Text style={{ fontSize: 11, marginTop: 4 }}>{parts.slice(0, mid).join(", ")}</Text>
                  <Text style={{ fontSize: 11 }}>{parts.slice(mid).join(", ")}</Text>
                </>
              );
            })()}
          </View>
          <Image src={COMPANY_DATA.logo} style={{ width: 55, height: 55 }} />
        </View> */}
        <GlobalPDFHeader/>

        <View style={{ borderBottom: "1px solid #000", marginBottom: 16 }} />

        {/* DATE + NAME */}
        <Text style={{ marginBottom: 12 }}>
          <Text style={{ fontWeight: "bold" }}>Date:</Text> {today}
        </Text>

        

        <Text
          style={{
            fontSize: 12,
            fontWeight: "bold",
            textDecoration: "underline",
            textAlign: "center",
            marginBottom: 14
          }}
        >
          INCREMENT LETTER
        </Text>

        {/* BODY */}
        <Text style={{ marginBottom: 10 }}>Dear {toTitleCase(shortName)},</Text>

        <Text style={{ marginBottom: 10 }}>
          I am pleased to inform you that due to your consistent outstanding performance and dedication to your role, we are providing you with a salary increment effective from <Text style={{ fontWeight: "bold" }}>{formattedEffective}</Text>.
        </Text>

        <Text style={{ marginBottom: 10 }}>
          Your new annual CTC will be <Text style={{ fontWeight: "bold" }}> {formattedRevised}</Text> which is an increase from your previous annual CTC of <Text style={{ fontWeight: "bold" }}> {formattedCurrent}</Text>.
        </Text>

        {(oldDesignation || newDesignation) && (
          <Text style={{ marginBottom: 10 }}>
            {oldDesignation && newDesignation && oldDesignation === newDesignation ? (
              <>
                Designation remains unchanged:{" "}
                <Text style={{ fontWeight: "bold" }}>{oldDesignation || "-"}</Text>.
              </>
            ) : (
              <>
                Designation update: <Text style={{ fontWeight: "bold" }}>{oldDesignation || "-"}</Text> to{" "}
                <Text style={{ fontWeight: "bold" }}>{newDesignation || "-"}</Text>.
              </>
            )}
          </Text>
        )}

        <Text style={{ marginBottom: 10 }}>
          Your recent contributions across various responsibilities and deliverables have not gone unnoticed, and this increment reflects our recognition of your continued efforts and commitment towards the goals of the organization.
        </Text>

        <Text style={{ marginBottom: 10 }}>
          We appreciate your continuous hard work and commitment to <Text style={{ fontWeight: "bold" }}>{COMPANY_DATA.name}</Text>, and we believe you will continue to excel and contribute towards the company’s success.
        </Text>

        <Text style={{ marginBottom: 10 }}>
          Thank you for being an integral part of our team. We look forward to seeing your continued growth and success.
        </Text>

        <GlobalPDFFooter/>
      </Page>

      {/* Revised CTC breakup — same layout as the offer letter's CTC page */}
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
        <GlobalPDFHeader />
        <View style={{ borderBottom: "1px solid #000", marginBottom: 8 }} />
        <CtcBreakdownTable ctc={ctc} enablePF={enablePF} />

        <View style={{ borderBottom: "1px solid #000", marginVertical: 8 }} />

        <View>
          <Text style={{ fontSize: 12, fontWeight: "bold", marginBottom: 6, textDecoration: "underline" }}>
            Acknowledgement and Acceptance
          </Text>
          <Text style={{ lineHeight: 1.4, marginBottom: 10 }}>
            I hereby acknowledge that I have read, understood, and agreed to the terms and conditions outlined in this increment letter. I accept the terms of this increment letter with Adysun Ventures Private Limited.
          </Text>
          <Text style={{ marginBottom: 6 }}>
            Candidate Name: <Text style={{ fontWeight: "bold" }}>{toTitleCase(employeeName)}</Text>
          </Text>
          <Text style={{ marginBottom: 10 }}>Signature: ________________________________</Text>

          {/* SIGN */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 18 }}>
            <View>
              <Text style={{ marginTop: 4 }}>
                <Text style={{ fontWeight: "bold" }}>Place:</Text> {signPlace || "-"}
              </Text>
              <Text style={{ marginTop: 4 }}>
                <Text style={{ fontWeight: "bold" }}>Date:</Text> {today}
              </Text>
            </View>

            <View style={{ width: "45%", textAlign: "right" }}>
              <Image
                src={COMPANY_DATA.signature}
                style={{ width: 120, height: 50, marginBottom: 4, alignSelf: "flex-end" }}
              />
              <Text style={{ fontWeight: "bold" }}>{COMPANY_DATA.hrName}</Text>
              <Text>{COMPANY_DATA.hrDesignation}</Text>
              <Text>{COMPANY_DATA.hrEmail}</Text>
            </View>
          </View>
        </View>
        <GlobalPDFFooter />
      </Page>
    </Document>
  );
};

/* ---------------- MAIN COMPONENT ---------------- */
export default function AppraisalLetterV2() {
  const { currentUserData } = useAuth();
  const selfEmployeeId = currentUserData?.userType === "employee" ? currentUserData?.id : null;

  const [candidates, setCandidates] = useState([]);
  const [employee, setEmployee] = useState(null);
  const [currentCTC, setCurrentCTC] = useState("");
  const [percentIncrease, setPercentIncrease] = useState("");
  const [revisedCTC, setRevisedCTC] = useState("");
  const [variablePay, setVariablePay] = useState("");
  const [enablePF, setEnablePF] = useState(false);
  const [effectiveDate, setEffectiveDate] = useState("");
  const [documentGenerateDate, setDocumentGenerateDate] = useState(new Date().toISOString().slice(0, 10));
  const [oldDesignation, setOldDesignation] = useState("");
  const [newDesignation, setNewDesignation] = useState("");
  const [showPDF, setShowPDF] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [employments, setEmployments] = useState({});
  const [employment, setEmployment] = useState({});

  useEffect(() => {
    async function load() {
      const visible = await fetchDocEmployees(selfEmployeeId);
      setCandidates(visible);

      if (selfEmployeeId && visible.length > 0) {
        const selfEmp = visible[0];
        setEmployee(selfEmp);
        const selfEmployment = await getEmploymentForEmployee(selfEmp.id);
        setEmployment(selfEmployment || {});
        autoFillFromEmployment(selfEmployment);
      }
    }
    load();
  }, [selfEmployeeId]);

  const getEmploymentForEmployee = async (employeeId) => {
    if (!employeeId) return null;
    if (employments[employeeId]) return employments[employeeId];
    const rows = await fetchDocEmploymentsFor(employeeId, selfEmployeeId);
    if (!rows.length) return null;
    // Latest employment record (an employee can have several).
    const nextEmployment = [...rows]
      .sort((a, b) => toDateMs(b?.startDate || b?.joiningDate) - toDateMs(a?.startDate || a?.joiningDate))[0];
    setEmployments((prev) => ({ ...prev, [employeeId]: nextEmployment }));
    return nextEmployment;
  };

  const autoFillFromEmployment = (empEmployment) => {
    if (!empEmployment) return;

    // Current CTC = latest revised CTC; top-level incrementedCtc can just mirror joining CTC.
    const latest = getLatestIncrement(empEmployment);
    const inferredCurrentCtc =
      latest?.incrementedCtc ||
      empEmployment?.incrementedCtc ||
      empEmployment?.newSalary ||
      empEmployment?.joiningCtc ||
      empEmployment?.salary ||
      "";
    const inferredOldDesignation =
      latest?.newDesignation ||
      empEmployment?.designation ||
      empEmployment?.jobTitle ||
      "";
    const inferredIncrementDate = normalizeDateForInput(
      empEmployment?.incrementDate ||
      empEmployment?.effectiveDate ||
      empEmployment?.appraisalDate ||
      ""
    );

    setCurrentCTC(inferredCurrentCtc ? String(inferredCurrentCtc) : "");
    setPercentIncrease("");
    setRevisedCTC("");
    // Latest package's variable pay / PF (increment if one exists, else joining).
    const inferredVariable = latest ? latest.incrementVariablePay : empEmployment?.joiningVariablePay;
    setVariablePay(inferredVariable ? String(inferredVariable) : "");
    setEnablePF(Boolean(latest ? latest.incrementPfIncluded : empEmployment?.joiningPfIncluded));
    if (inferredOldDesignation) setOldDesignation(inferredOldDesignation);
    if (inferredOldDesignation) setNewDesignation(inferredOldDesignation);
    if (inferredIncrementDate) {
      setEffectiveDate(inferredIncrementDate);
      setDocumentGenerateDate(inferredIncrementDate);
    }
  };

  const invalidVariable =
    variablePay !== "" && (Number(variablePay) < 0 || Number(variablePay) > Number(revisedCTC || 0));

  const canGenerate = Boolean(
    employee &&
    currentCTC &&
    percentIncrease &&
    Number(percentIncrease) > 0 &&
    revisedCTC &&
    !invalidVariable &&
    effectiveDate &&
    documentGenerateDate
  );

  const calcRevised = (current, percent) => {
    if (!current || !percent) return "";
    return (Number(current) + Number(current) * (percent / 100)).toFixed(0);
  };

  const calcPercent = (current, revised) => {
    if (!current || !revised) return "";
    return (((revised - current) / current) * 100).toFixed(2);
  };

  const onPercentChange = (v) => {
    setPercentIncrease(v);
    setRevisedCTC(calcRevised(currentCTC, v));
  };

  const onRevisedChange = (v) => {
    setRevisedCTC(v);
    setPercentIncrease(calcPercent(currentCTC, v));
  };
  const invalidPercent = percentIncrease !== "" && Number(percentIncrease) <= 0;

  const generate = () => {
    if (!employee) return toast.error("Select employee");
    if (!currentCTC) return toast.error("Enter current CTC");
    if (!percentIncrease) return toast.error("Enter % increase");
    if (invalidPercent) return toast.error("% increase must be greater than 0");
    if (!revisedCTC) return toast.error("Revised CTC missing");
    if (invalidVariable) return toast.error("Variable pay must be between 0 and revised CTC");
    if (!effectiveDate) return toast.error("Select effective date");
    if (!documentGenerateDate) return toast.error("Select document generate date");
    setShowPDF(true);
  };

  const useIncrementDateFor = (targetSetter) => {
    const incrementDate = normalizeDateForInput(
      employment?.incrementDate ||
      employment?.effectiveDate ||
      employment?.appraisalDate ||
      ""
    );
    if (!incrementDate) {
      toast.error("Increment date is not available for selected employee");
      return;
    }
    targetSetter(incrementDate);
  };

  return (
    <div className="w-full pt-6">
      <Toaster position="top-center" />

      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <TableHeader
          title="Increment Letter"
          backButton={{
            href: selfEmployeeId ? "/employee/documents" : "/dashboard/documents",
            label: "Back",
          }}
          searchValue=""
          onSearchChange={() => {}}
          showStats={false}
          showSearch={false}
          showFilter={false}
          headerClassName="px-6 py-6"
          actionButtons={[
            {
              label: "Generate",
              icon: <FiDownload size={18} />,
              variant: "success",
              disabled: !canGenerate,
              onClick: generate,
            },
          ]}
        />
  <div className="w-full border-t border-gray-200 my-4"></div>
        <div className="p-4 space-y-6">

          {/* SECTION CARD */}
          <div>
            {/* <h2 className="text-lg font-semibold text-gray-800 mb-2 border-l-4 border-blue-500 pl-2">
              Increment Information
            </h2> */}

            <div className="bg-white p-4 rounded-lg">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                
                {!selfEmployeeId && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Employee <span className="text-red-500">*</span>
                  </label>
                
                  <Combobox
                  value={employee}
                  onChange={async (e) => {
                    const nextEmployee = e || null;
                    setEmployee(nextEmployee);
                    if (!nextEmployee?.id) {
                      setEmployment(null);
                      return;
                    }
                    const nextEmployment = await getEmploymentForEmployee(nextEmployee.id);
                    setEmployment(nextEmployment || null);
                    autoFillFromEmployment(nextEmployment);
                  }}
                >
                  <div className="relative">
                
                    <Combobox.Input
                      className="w-full p-2 pr-10 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                      placeholder="Select or Search employee..."
                      displayValue={(emp) => emp?.name ?? ""}
                      onChange={(event) => setSearchTerm(event.target.value)}
                    />
                    {employee && (
                      <button
                        type="button"
                        onClick={() => {
                          setEmployee(null);
                          setEmployment(null);
                          setSearchTerm("");
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                        aria-label="Clear selected employee"
                        title="Clear"
                      >
                        <FiX size={16} />
                      </button>
                    )}
                
                    <Combobox.Options className="absolute z-10 w-full bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto mt-1">
                      {candidates
                        .filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()))
                        .map(emp => (
                          <Combobox.Option
                            key={emp.id}
                            value={emp}
                            className={({ active }) =>
                              `cursor-pointer px-3 py-2 ${active ? 'bg-blue-600 text-white' : 'bg-white text-gray-900'}`
                            }
                          >
                            {emp.name}
                          </Combobox.Option>
                        ))}
                
                      {candidates.filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase())).length === 0 && (
                        <div className="px-3 py-2 text-gray-500 italic">
                          No results found
                        </div>
                      )}
                    </Combobox.Options>
                  </div>
                </Combobox>
                
                </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Current CTC (Annual) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    className="w-full p-2 border rounded-md"
                    placeholder="Enter current CTC"
                    value={currentCTC}
                    onChange={(e) => setCurrentCTC(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    % Increase <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    className={`w-full p-2 border rounded-md ${invalidPercent ? "border-red-500" : ""}`}
                    placeholder="Enter percentage increase"
                    value={percentIncrease}
                    onChange={(e) => onPercentChange(e.target.value)}
                    min={0.01}
                    step={0.01}
                  />
                  {invalidPercent && (
                    <p className="mt-1 text-xs text-red-600">% Increase must be greater than 0</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Revised CTC (Annual) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    className="w-full p-2 border rounded-md"
                    placeholder="Enter revised CTC"
                    value={revisedCTC}
                    onChange={(e) => onRevisedChange(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Revised Variable Pay (Annual)
                  </label>
                  <input
                    type="number"
                    min={0}
                    className="w-full p-2 border rounded-md"
                    placeholder="0"
                    value={variablePay}
                    onChange={(e) => setVariablePay(e.target.value)}
                  />
                  {invalidVariable && (
                    <p className="mt-1 text-xs text-red-600">Must be between 0 and revised CTC</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">PF</label>
                  <div className="w-full p-2 border border-gray-300 rounded-md bg-white flex items-center gap-2">
                    <input
                      id="increment-enable-pf"
                      type="checkbox"
                      checked={enablePF}
                      onChange={(e) => setEnablePF(e.target.checked)}
                      className="h-4 w-4"
                    />
                    <label htmlFor="increment-enable-pf" className="text-sm text-gray-700">
                      Enable PF (12% of Basic)
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Document Generate Date <span className="text-red-500">*</span>
                  </label>
                  <DateDropdown value={documentGenerateDate} onChange={setDocumentGenerateDate} />
                  <button
                    type="button"
                    onClick={() => useIncrementDateFor(setDocumentGenerateDate)}
                    className="mt-2 text-sm text-blue-600 hover:text-blue-700 underline"
                  >
                    Increment Date
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Effective Date <span className="text-red-500">*</span>
                  </label>
                  <DateDropdown value={effectiveDate} onChange={setEffectiveDate} />
                  <button
                    type="button"
                    onClick={() => useIncrementDateFor(setEffectiveDate)}
                    className="mt-2 text-sm text-blue-600 hover:text-blue-700 underline"
                  >
                    Increment Date
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Old Designation
                  </label>
                  <input
                    type="text"
                    className="w-full p-2 border rounded-md"
                    placeholder="Enter old designation"
                    value={oldDesignation}
                    onChange={(e) => setOldDesignation(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    New Designation
                  </label>
                  <input
                    type="text"
                    className="w-full p-2 border rounded-md"
                    placeholder="Enter new designation"
                    value={newDesignation}
                    onChange={(e) => setNewDesignation(e.target.value)}
                  />
                </div>

              </div>
            </div>
          </div>
          <div className="-mx-6 border-t border-gray-200 my-4"></div>
          <div className="pt-0 flex items-center justify-between mt-4">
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
              onClick={generate}
              className={`flex items-center px-6 py-2 rounded-lg shadow-sm ${
                canGenerate
                  ? "bg-green-600 text-white hover:bg-green-700"
                  : "bg-gray-300 text-gray-500 cursor-not-allowed"
              }`}
            >
              <FiDownload size={18} className="mr-2" />
              <span>Generate</span>
            </button>
          </div>

        </div>
      </div>

      {/* PREVIEW */}
      {showPDF && employee && (
        <div className="bg-white rounded-lg shadow-lg p-4 mt-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-bold">PDF Preview</h3>

            <div className="flex items-center gap-2">
              <PDFDownloadLink
                document={
                  <AppraisalLetterPDF
                    employee={employee}
                    currentCTC={currentCTC}
                    percentIncrease={percentIncrease}
                    revisedCTC={revisedCTC}
                    effectiveDate={effectiveDate}
                    documentGenerateDate={documentGenerateDate}
                    signPlace={employment?.location || "Pune"}
                    oldDesignation={oldDesignation}
                    newDesignation={newDesignation}
                    variablePay={variablePay}
                    enablePF={enablePF}
                  />
                }
                fileName={`Appraisal_${employee.name}.pdf`}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                <FiDownload size={18} className="shrink-0" aria-hidden />
                Download PDF
              </PDFDownloadLink>
            </div>
          </div>

          <div className="border rounded-lg" style={{ height: "80vh" }}>
            <PDFViewer width="100%" height="100%">
              <AppraisalLetterPDF
                employee={employee}
                currentCTC={currentCTC}
                percentIncrease={percentIncrease}
                revisedCTC={revisedCTC}
                effectiveDate={effectiveDate}
                documentGenerateDate={documentGenerateDate}
                signPlace={employment?.location || "Pune"}
                oldDesignation={oldDesignation}
                newDesignation={newDesignation}
                variablePay={variablePay}
                enablePF={enablePF}
              />
            </PDFViewer>
          </div>
        </div>
      )}
    </div>
  );
}