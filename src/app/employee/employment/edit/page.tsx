import { FiCheckCircle, FiX } from 'react-icons/fi';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { useRouter } from '@/lib/navigation';
import toast, { Toaster } from 'react-hot-toast';
import EmployeeLayout from '@/components/layout/EmployeeLayout';
import { useAuth } from '@/context/AuthContext';
import { getEmployeeSelfEmployment, updateEmployeeSelfEmployment } from '@/utils/firebaseUtils';
import { Employment } from '@/types';
import { toastError } from '@/lib/errorCode';

type FormKey =
  | 'bankName' | 'accountNo' | 'ifscCode' | 'accountHolderName' | 'panNumber'
  | 'reportingManager' | 'location' | 'workSchedule' | 'probationPeriod' | 'noticePeriod';

// Blank is allowed; a filled value must match.
const FIELDS: {
  key: FormKey; label: string; placeholder: string; maxLength: number;
  test?: RegExp; message?: string; upper?: boolean; heading?: string;
}[] = [
  { key: 'reportingManager', label: 'Reporting Manager', placeholder: 'Manager name', maxLength: 50, test: /^[A-Za-z .]{2,}$/, message: 'Use letters only' },
  { key: 'location', label: 'Location', placeholder: 'e.g. Pune', maxLength: 50, test: /^.{2,}$/, message: 'Enter at least 2 characters' },
  { key: 'workSchedule', label: 'Work Schedule', placeholder: 'e.g. Mon-Fri 10 AM-7 PM', maxLength: 50, test: /^.{2,}$/, message: 'Enter at least 2 characters' },
  { key: 'probationPeriod', label: 'Probation Period', placeholder: 'e.g. 6 months', maxLength: 30, test: /^.{2,}$/, message: 'Enter at least 2 characters' },
  { key: 'noticePeriod', label: 'Notice Period', placeholder: 'e.g. 30 days', maxLength: 30, test: /^.{2,}$/, message: 'Enter at least 2 characters' },
  { key: 'bankName', label: 'Bank Name', placeholder: 'e.g. HDFC Bank', maxLength: 50, test: /^[A-Za-z .&]{2,}$/, message: 'Use letters only', heading: 'Bank Details' },
  { key: 'accountHolderName', label: 'Account Holder', placeholder: 'Name as in bank', maxLength: 50, test: /^[A-Za-z .]{2,}$/, message: 'Use letters only' },
  { key: 'accountNo', label: 'Account No.', placeholder: '9–18 digits', maxLength: 18, test: /^\d{9,18}$/, message: 'Enter 9–18 digits' },
  { key: 'ifscCode', label: 'IFSC Code', placeholder: 'e.g. HDFC0000001', maxLength: 11, test: /^[A-Z]{4}0[A-Z0-9]{6}$/, message: 'Enter a valid IFSC (e.g. HDFC0000001)', upper: true },
  { key: 'panNumber', label: 'PAN', placeholder: 'ABCDE1234F', maxLength: 10, test: /^[A-Z]{5}[0-9]{4}[A-Z]$/, message: 'Enter a valid PAN (e.g. ABCDE1234F)', upper: true },
];

export default function EmployeeEmploymentEditPage() {
  const router = useRouter();
  const { currentUserData } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [employmentData, setEmploymentData] = useState<Employment[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FormKey, string>>>({});

  const currentEmployment = useMemo(
    () => employmentData.find((emp) => !emp.endDate) || employmentData[0],
    [employmentData]
  );

  const [form, setForm] = useState<Record<FormKey, string>>({
    bankName: '',
    accountNo: '',
    ifscCode: '',
    accountHolderName: '',
    panNumber: '',
    reportingManager: '',
    location: '',
    workSchedule: '',
    probationPeriod: '',
    noticePeriod: '',
  });

  useEffect(() => {
    const run = async () => {
      try {
        if (!currentUserData?.id || currentUserData.userType !== 'employee') return;
        setLoading(true);
        const employments = await getEmployeeSelfEmployment(currentUserData.id);
        setEmploymentData(employments);
      } catch (e) {
        console.error(e);
        toastError('ME-EMPL-EDIT-LOAD', e, 'Failed to load employment information');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [currentUserData?.id, currentUserData?.userType]);

  useEffect(() => {
    if (!currentEmployment) return;
    setForm({
      bankName: currentEmployment.bankName || '',
      accountNo: currentEmployment.accountNo || '',
      ifscCode: currentEmployment.ifscCode || '',
      accountHolderName: currentEmployment.accountHolderName || '',
      panNumber: currentEmployment.panNumber || '',
      reportingManager: currentEmployment.reportingManager || '',
      location: currentEmployment.location || '',
      workSchedule: currentEmployment.workSchedule || '',
      probationPeriod: currentEmployment.probationPeriod || '',
      noticePeriod: currentEmployment.noticePeriod || '',
    });
  }, [currentEmployment]);

  if (!currentUserData || currentUserData.userType !== 'employee') return null;

  const onSave = async () => {
    try {
      if (!currentEmployment?.id) {
        toast.error('Employment record not found');
        return;
      }
      const errs: Partial<Record<FormKey, string>> = {};
      for (const f of FIELDS) {
        const v = form[f.key].trim();
        if (v && f.test && !f.test.test(v)) errs[f.key] = f.message;
      }
      setFieldErrors(errs);
      if (Object.keys(errs).length) {
        toast.error('Please fix the highlighted fields');
        return;
      }
      setSaving(true);
      await updateEmployeeSelfEmployment(currentUserData.id, currentEmployment.id, {
        ...form,
        ifscCode: form.ifscCode?.toUpperCase().trim(),
        panNumber: form.panNumber?.toUpperCase().trim(),
      });
      toast.success('Employment updated');
      router.push('/employee/employment');
    } catch (e) {
      console.error(e);
      toastError('ME-EMPL-UPD', e, 'Failed to update employment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <EmployeeLayout
      breadcrumbItems={[
        { label: 'Dashboard', href: '/employee-dashboard' },
        { label: 'My Employment', href: '/employee/employment' },
        { label: 'Edit Employment', isCurrent: true },
      ]}
    >
      <Toaster position="top-center" />

      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-semibold text-gray-800">Edit Employment</h1>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push('/employee/employment')}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            >
              <FiX className="w-4 h-4" />
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || loading || !currentEmployment}
              onClick={onSave}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FiCheckCircle className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-gray-500">Loading...</p>
        ) : !currentEmployment ? (
          <p className="text-gray-500">No employment record found.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {FIELDS.map((f) => (
              <Fragment key={f.key}>
                {f.heading && (
                  <div className="md:col-span-4">
                    <h2 className="text-lg font-semibold text-gray-800 mt-2">{f.heading}</h2>
                  </div>
                )}
                <div>
                <label className="block text-sm font-medium mb-1">{f.label}</label>
                <input
                  className="w-full p-2 border rounded-md"
                  placeholder={f.placeholder}
                  maxLength={f.maxLength}
                  value={form[f.key]}
                  onChange={(e) => {
                    const v = f.upper ? e.target.value.toUpperCase().trim() : e.target.value;
                    setForm((p) => ({ ...p, [f.key]: v }));
                    setFieldErrors((p) => ({ ...p, [f.key]: '' }));
                  }}
                />
                {fieldErrors[f.key] && <p className="mt-1 text-sm text-red-600">{fieldErrors[f.key]}</p>}
                </div>
              </Fragment>
            ))}
          </div>
        )}
      </div>
    </EmployeeLayout>
  );
}

