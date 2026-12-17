
import { useState, useEffect } from 'react';
import { useParams } from '@/lib/navigation';
import { useRouter, useSearchParams } from '@/lib/navigation';
import { FaRupeeSign } from 'react-icons/fa';
import { FiBook, FiBriefcase, FiEdit, FiLogIn, FiRefreshCw, FiTrash2, FiUser, FiX } from 'react-icons/fi';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { formatDateToDayMonYear, formatDateToDayMonYearWithTime } from '@/utils/documentUtils';
import { useEmployee, useDeleteEmployee } from '@/hooks/useEmployees';
import { useEmploymentsByEmployee } from '@/hooks/useEmployments';
import { useSalariesByEmployee } from '@/hooks/useSalaries';
import SalaryHeatmap from '@/components/ui/SalaryHeatmap';
import { queryKeys } from '@/lib/queryKeys';
import { getAdminNameById, getEmployeeNameById } from '@/utils/firebaseUtils';
import toast, { Toaster } from 'react-hot-toast';
import TableHeader from '@/components/ui/TableHeader';
import { useQueryClient } from '@tanstack/react-query';
import { db } from '@/firebase/config';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { toastError } from '@/lib/errorCode';



export default function EmployeeViewPage() {
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [createdByAdmin, setCreatedByAdmin] = useState<string>('');
  const [updatedByAdmin, setUpdatedByAdmin] = useState<string>('');
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { id } = useParams() as { id: string };
  const [officialEmail, setOfficialEmail] = useState<string>('');
  
  // Add safety check for id
  if (!id) {
    return (
      <DashboardLayout
        breadcrumbItems={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Employees', href: '/employees' },
          { label: 'Error', isCurrent: true }
        ]}
      >
        <div className="bg-white rounded-lg shadow-sm p-6">
          <p className="text-red-600">Error: Employee ID not found</p>
        </div>
      </DashboardLayout>
    );
  }

  // Use Tanstack Query for employee data
  const {
    data: employee,
    isLoading,
    isError,
    error
  } = useEmployee(id);

  useEffect(() => {
    let cancelled = false;
    const buildCandidate = (name: string, suffix: number) => {
      const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
      const first = (parts[0] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const last = (parts[parts.length - 1] || parts[0] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const lastInitial = (last[0] || first[0] || 'x').toLowerCase();
      const core = `${first}.${lastInitial}${suffix > 0 ? String(suffix) : ''}`;
      return `${core}@adysunventures.com`;
    };

    const resolveUniqueOfficialEmail = async () => {
      if (!employee) return;
      const existing = String((employee as any).officialEmail || '').trim();
      if (existing) {
        if (!cancelled) setOfficialEmail(existing);
        return;
      }
      const name = String(employee.name || '').trim();
      if (!name) {
        if (!cancelled) setOfficialEmail('');
        return;
      }

      for (let suffix = 0; suffix <= 20; suffix += 1) {
        const candidate = buildCandidate(name, suffix);
        // Cached employees list (from the Employees page) answers this without a read.
        const cachedList = queryClient.getQueryData<any[]>(queryKeys.employees.list());
        const isTakenByOther = cachedList
          ? cachedList.some((e) => e.id !== id && e.officialEmail === candidate)
          : (await getDocs(query(collection(db, 'employees'), where('officialEmail', '==', candidate)))).docs.some((d) => d.id !== id);
        if (!isTakenByOther) {
          if (!cancelled) setOfficialEmail(candidate);
          return;
        }
      }

      // Fallback (shouldn't happen)
      if (!cancelled) setOfficialEmail(buildCandidate(name, Date.now() % 1000));
    };

    resolveUniqueOfficialEmail().catch((e) => {
      console.error('Failed to generate official email', e);
    });

    return () => {
      cancelled = true;
    };
  }, [employee, id]);

  // Use Tanstack Query for employments data
  const {
    data: employments = [],
    isLoading: employmentsLoading,
    isError: employmentsError,
    refetch: refetchEmployments
  } = useEmploymentsByEmployee(id);

  // Ensure employments is always an array
  const safeEmployments = Array.isArray(employments) ? employments : [];
  const { data: salaries = [] } = useSalariesByEmployee(id);

  // Debug logging for deployed environment

  // Use mutation for delete operation
  const deleteEmployeeMutation = useDeleteEmployee();

  // Handle error states
  // Report a failed load once (calling toast during render re-renders in a loop).
  useEffect(() => {
    if (!isError || !error) return;
    console.error('Employee data error:', error);
    toast.error('Failed to load employee data');
  }, [isError, error]);

  if (employmentsError) {
    console.error('Employments data error:', employmentsError);
    toast.error('Failed to load employment data');
  }

  const handleDeleteClick = () => {
    setDeleteConfirm(true);
  };

  const confirmDelete = async () => {
    if (!id) {
      toast.error('Employee ID not found');
      return;
    }
    
    try {
      toast.loading('Deleting employee...', { id: 'delete-employee' });
      await deleteEmployeeMutation.mutateAsync(id);
      toast.success('Employee deleted successfully', { id: 'delete-employee' });
      router.push('/employees');
    } catch (error: any) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete employee';
      toastError('EMP-VIEW-DEL', error, 'Failed to delete employee', 'delete-employee');
    }
  };

  const cancelDelete = () => {
    setDeleteConfirm(false);
  };

  // Check for employment creation success and invalidate cache
  useEffect(() => {
    const employmentCreated = searchParams?.get('employmentCreated');
    if (employmentCreated === 'true') {
      // Invalidate employments cache for this employee
      queryClient.invalidateQueries({ queryKey: ['employments', 'employee', id] });
      // Also refetch to get fresh data
      refetchEmployments();
      toast.success('Employment created successfully!');
    }
  }, [searchParams, queryClient, id, refetchEmployments]);

  // Fetch admin names for audit trail
  useEffect(() => {
    const fetchAdminNames = async () => {
      if (employee) {
        try {
          const resolveActorName = async (actorId?: string) => {
            if (!actorId) return '';
            const adminName = await getAdminNameById(actorId);
            if (adminName && adminName !== 'Unknown Admin') return adminName;
            const employeeName = await getEmployeeNameById(actorId);
            if (employeeName && employeeName !== 'Unknown Employee') return employeeName;
            return 'Unknown';
          };

          if (employee.createdBy) {
            const createdByName = await resolveActorName(employee.createdBy);
            setCreatedByAdmin(createdByName);
          }

          if (employee.updatedBy) {
            const updatedByName = await resolveActorName(employee.updatedBy);
            setUpdatedByAdmin(updatedByName);
          }
        } catch (error) {
          console.error('Error fetching admin names:', error);
        }
      }
    };

    fetchAdminNames();
  }, [employee]);

  if (isLoading || employmentsLoading) {
    return (
      <DashboardLayout
        breadcrumbItems={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Employees', href: '/employees' },
          { label: 'Loading...', isCurrent: true }
        ]}
      >
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {/* Skeleton for TableHeader */}
          <div className="space-y-6">
            {/* Title and Action Buttons Skeleton */}
            <div className="flex justify-between items-center px-6 py-6">
              <div className="flex items-center">
                <div className="bg-gray-200 h-10 w-20 rounded-full animate-pulse"></div>
              </div>
              <div className="flex space-x-2">
                <div className="bg-gray-200 h-10 w-20 rounded animate-pulse"></div>
                <div className="bg-gray-200 h-10 w-20 rounded animate-pulse"></div>
                <div className="bg-gray-200 h-10 w-20 rounded animate-pulse"></div>
              </div>
            </div>
            
            {/* Content Skeleton */}
            <div className="px-6 pb-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="bg-gray-200 h-20 rounded animate-pulse"></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!employee) {
    return (
      <DashboardLayout
        breadcrumbItems={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Employees', href: '/employees' },
          { label: 'Not Found', isCurrent: true }
        ]}
      >
        <div className="bg-white rounded-lg shadow-sm p-6">
          <p className="text-red-600">Employee not found</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      breadcrumbItems={[
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'Employees', href: '/employees' },
        { label: employee.name, isCurrent: true }
      ]}
    >
      <Toaster />

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
          onClick={cancelDelete}
          role="presentation"
        >
          <div
            className="bg-white rounded-lg p-6 max-w-md w-full mx-4 relative"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <button
              type="button"
              onClick={cancelDelete}
              aria-label="Close delete popup"
              className="absolute top-4 right-4 h-8 w-8 rounded-full border border-gray-300 text-gray-500 hover:text-gray-700 hover:bg-gray-100 inline-flex items-center justify-center"
            >
              <FiX className="w-4 h-4" />
            </button>
            <h3 className="text-lg font-medium text-gray-900 mb-4">Confirm Delete</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete employee "{employee.name}"? This action cannot be undone.
            </p>
            <div className="flex items-center justify-between gap-3">
              <button
                onClick={cancelDelete}
                className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 bg-transparent hover:bg-gray-50 inline-flex items-center gap-2"
              >
                <FiX className="w-4 h-4" />
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleteEmployeeMutation.isPending}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-full hover:bg-red-700 disabled:opacity-50"
              >
                <FiTrash2 className="w-4 h-4" />
                {deleteEmployeeMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <TableHeader
          title={`Employee Details`}
          total={1}
          active={employee.status === 'active' ? 1 : 0}
          inactive={employee.status === 'inactive' ? 1 : 0}
          searchValue=""
          onSearchChange={() => {}}
          showSearch={false}
          showStats={false}
          customReloadButton={
            <button
              type="button"
              onClick={() => router.refresh()}
              className="p-1 rounded-full border border-gray-300 text-gray-400 hover:text-gray-600 hover:bg-gray-100"
              aria-label="Reload"
            >
              <FiRefreshCw size={14} />
            </button>
          }
          backButton={{ href: '/employees', label: 'Back' }}
          actionButtons={[
            ...(safeEmployments && safeEmployments.length > 0 && safeEmployments[0] ? [
              { 
                label: 'Employment', 
                icon: <FiBriefcase />, 
                variant: 'primary' as const, 
                href: `/employments/${safeEmployments[0].id}` 
              },
              { 
                label: 'Salary', 
                icon: <FaRupeeSign />, 
                variant: 'purple' as const, 
                href: `/salaries?employeeId=${id}` 
              },
            ] : [
              { 
                label: 'Employment', 
                icon: <FiBriefcase />, 
                variant: 'primary' as const, 
                href: `/employments/add?employeeId=${id}` 
              },
              { 
                label: 'Salary', 
                icon: <FaRupeeSign />, 
                variant: 'purple' as const, 
                href: `/salaries/add?employeeId=${id}` 
              }
            ]),
            { label: 'Edit Employee', icon: <FiEdit />, variant: 'orange' as const, href: `/employees/${id}/edit` },
            {
              label: 'Login Logs',
              icon: <FiLogIn />,
              variant: 'warning' as const,
              href: `/employees/${id}/login-logs`,
            },
            { 
              label: 'Delete Employee', 
              icon: <FiTrash2 />, 
              variant: 'danger' as const, 
              onClick: handleDeleteClick,
              disabled: deleteEmployeeMutation.isPending
            }
          ]}
        />

        <div className="px-6 pb-2">
          <SalaryHeatmap employeeId={id} employments={safeEmployments} salaries={salaries} addHref={`/salaries/add?employeeId=${id}`} />

          {/* Personal Details Section */}
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
              <FiUser className="mr-2" /> Personal Details
            </h2>

            {/* 1. Basic Information */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <p className="text-lg font-medium text-gray-900">{employee.name || '-'}</p>
                <p className="text-sm text-gray-500">Full Name</p>
              </div>

              <div>
                <p className="text-lg font-medium text-gray-900">
                  {employee.dateOfBirth ? formatDateToDayMonYear(employee.dateOfBirth) : '-'}
                </p>
                <p className="text-sm text-gray-500">Date of Birth</p>
              </div>

              <div>
                <span
                  className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                    employee.status === 'active'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {employee.status}
                </span>
                <p className="text-sm text-gray-500 mt-2">Status</p>
              </div>

              <div>
                <p className="text-lg font-medium text-gray-900">{employee.homeTown || '-'}</p>
                <p className="text-sm text-gray-500">Home Town</p>
              </div>

              <div>
                <span
                  className={`text-xs leading-5 font-semibold ${
                    (employee.employeeType || 'internal') === 'internal'
                      ? 'text-blue-800'
                      : 'text-orange-800'
                  }`}
                >
                  {(employee.employeeType || 'internal') === 'internal' ? 'Internal' : 'External'}
                </span>
                <p className="text-sm text-gray-500 mt-2">Employee Type</p>
              </div>

              <div>
                {(() => {
                  const primaryEmployment = safeEmployments[0];
                  const isResigned = primaryEmployment?.isResignation === true;

                  return (
                    <span
                      className={`text-xs leading-5 font-semibold ${
                        isResigned ? 'text-red-800' : 'text-green-800'
                      }`}
                    >
                      {isResigned ? 'Resigned' : 'Working'}
                    </span>
                  );
                })()}
                <p className="text-sm text-gray-500 mt-2">Employment Status</p>
              </div>
            </div>
          </div>
          {/* Gray divider after Basic Information */}
          <div className="border-t border-gray-200 my-2" />

          {/* 2. Contact Information Section */}
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Contact Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <p className="text-lg font-medium text-gray-900">{employee.phone || '-'}</p>
                <p className="text-sm text-gray-500">Mobile No.</p>
              </div>

              <div>
                <p className="text-lg font-medium text-gray-900">{employee.email || '-'}</p>
                <p className="text-sm text-gray-500">Email</p>
              </div>

              <div>
                <p className="text-lg font-medium text-gray-900">{officialEmail || '-'}</p>
                <p className="text-sm text-gray-500">Official Email</p>
              </div>

              <div className="md:col-span-2">
                <p className="text-lg font-medium text-gray-900">{employee.currentAddress || '-'}</p>
                <p className="text-sm text-gray-500">Current Address</p>
              </div>

              <div className="md:col-span-2">
                <p className="text-lg font-medium text-gray-900">{employee.permanentAddress || '-'}</p>
                <p className="text-sm text-gray-500">Permanent Address</p>
              </div>
            </div>
          </div>
          {/* Gray divider after Contact Information */}
          <div className="border-t border-gray-200 my-2" />

          {/* 3. Identification Document Section */}
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Identification Documents</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <p className="text-lg font-medium text-gray-900">{employee.aadharCard || '-'}</p>
                <p className="text-sm text-gray-500">Aadhaar No.</p>
              </div>

              <div>
                <p className="text-lg font-medium text-gray-900">{employee.drivingLicense || '-'}</p>
                <p className="text-sm text-gray-500">Driving License</p>
              </div>

              <div>
                <p className="text-lg font-medium text-gray-900">{(employee as any).voterID || '-'}</p>
                <p className="text-sm text-gray-500">Voter ID</p>
              </div>

              <div>
                <p className="text-lg font-medium text-gray-900">{employee.panCard || '-'}</p>
                <p className="text-sm text-gray-500">PAN</p>
              </div>
            </div>
          </div>
          {/* Gray divider after Identification Documents */}
          <div className="border-t border-gray-200 my-2" />

          {/* Educational Details Section */}
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
              <FiBook className="mr-2" /> Educational Details
            </h2>
            
            {/* Graduation */}
            <h3 className="text-md font-medium text-gray-700 mt-6 mb-4">Graduation</h3>
            {employee.graduation ? (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-lg font-medium text-gray-900">{employee.graduation.degree || '-'}</p>
                  <p className="text-sm text-gray-500">Degree</p>
                </div>
                
                <div>
                  <p className="text-lg font-medium text-gray-900">{employee.graduation.branch || '-'}</p>
                  <p className="text-sm text-gray-500">Branch</p>
                </div>
                
                <div>
                  <p className="text-lg font-medium text-gray-900">
                    {employee.graduation.month ? `${employee.graduation.month} ` : ''}
                    {employee.graduation.passingYear || '-'}
                  </p>
                  <p className="text-sm text-gray-500">Passing Year</p>
                </div>
                
                <div>
                  <p className="text-lg font-medium text-gray-900">{employee.graduation.collegeName || '-'}</p>
                  <p className="text-sm text-gray-500">College Name</p>
                </div>
                
                <div>
                  <p className="text-lg font-medium text-gray-900">{employee.graduation.universityName || '-'}</p>
                  <p className="text-sm text-gray-500">University</p>
                </div>
                
                <div>
                  <p className="text-lg font-medium text-gray-900">{employee.graduation.marks || '-'}</p>
                  <p className="text-sm text-gray-500">Marks</p>
                </div>
                
                <div>
                  <p className="text-lg font-medium text-gray-900">{employee.graduation.grade || '-'}</p>
                  <p className="text-sm text-gray-500">Grade</p>
                </div>
              </div>
            ) : (
              <div className="mb-4">
                <p className="text-gray-500 italic">No graduation details available</p>
              </div>
            )}
            
            {/* Secondary Education (12th/Diploma) */}
            <h3 className="text-md font-medium text-gray-700 mt-6 mb-4">12th Standard / Diploma</h3>
            {employee.secondaryEducation && employee.secondaryEducation.length > 0 ? (
              <div className="space-y-4">
                {employee.secondaryEducation.map((entry, index) => (
                  <div key={entry.id}>
                    {/* Type Badge */}
                    <div className="flex items-center gap-2 mb-3">
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                        entry.type === '12th' 
                          ? 'bg-blue-100 text-blue-700' 
                          : 'bg-purple-100 text-purple-700'
                      }`}>
                        {entry.type === '12th' ? '12th Standard' : 'Diploma'}
                      </span>
                      {index > 0 && (
                        <span className="text-sm text-gray-500">Entry {index + 1}</span>
                      )}
                    </div>
                    
                    {/* Display Fields */}
                    {entry.type === '12th' && entry.twelthData && (
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        {entry.twelthData.branch && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">{entry.twelthData.branch}</p>
                            <p className="text-sm text-gray-500">Branch</p>
                          </div>
                        )}
                        {(entry.twelthData.month || entry.twelthData.passingYear) && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">
                              {entry.twelthData.month ? `${entry.twelthData.month} ` : ''}
                              {entry.twelthData.passingYear || '-'}
                            </p>
                            <p className="text-sm text-gray-500">Passing Year</p>
                          </div>
                        )}
                        {entry.twelthData.schoolName && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">{entry.twelthData.schoolName}</p>
                            <p className="text-sm text-gray-500">School</p>
                          </div>
                        )}
                        {entry.twelthData.board && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">{entry.twelthData.board}</p>
                            <p className="text-sm text-gray-500">Board</p>
                          </div>
                        )}
                        {entry.twelthData.marks && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">{entry.twelthData.marks}</p>
                            <p className="text-sm text-gray-500">Marks</p>
                          </div>
                        )}
                        {entry.twelthData.grade && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">{entry.twelthData.grade}</p>
                            <p className="text-sm text-gray-500">Grade</p>
                          </div>
                        )}
                      </div>
                    )}
                    
                    {entry.type === 'diploma' && entry.diplomaData && (
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        {entry.diplomaData.name && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">{entry.diplomaData.name}</p>
                            <p className="text-sm text-gray-500">Diploma Name</p>
                          </div>
                        )}
                        {entry.diplomaData.branch && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">{entry.diplomaData.branch}</p>
                            <p className="text-sm text-gray-500">Branch</p>
                          </div>
                        )}
                        {(entry.diplomaData.month || entry.diplomaData.passingYear) && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">
                              {entry.diplomaData.month ? `${entry.diplomaData.month} ` : ''}
                              {entry.diplomaData.passingYear || '-'}
                            </p>
                            <p className="text-sm text-gray-500">Passing Year</p>
                          </div>
                        )}
                        {entry.diplomaData.collegeName && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">{entry.diplomaData.collegeName}</p>
                            <p className="text-sm text-gray-500">College Name</p>
                          </div>
                        )}
                        {entry.diplomaData.institute && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">{entry.diplomaData.institute}</p>
                            <p className="text-sm text-gray-500">Institute</p>
                          </div>
                        )}
                        {entry.diplomaData.marks && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">{entry.diplomaData.marks}</p>
                            <p className="text-sm text-gray-500">Marks</p>
                          </div>
                        )}
                        {entry.diplomaData.grade && (
                          <div>
                            <p className="text-lg font-medium text-gray-900">{entry.diplomaData.grade}</p>
                            <p className="text-sm text-gray-500">Grade</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="mb-4">
                <p className="text-gray-500 italic">No 12th standard or diploma details available</p>
              </div>
            )}
            
            {/* 10th Standard */}
            <h3 className="text-md font-medium text-gray-700 mt-6 mb-4">10th Standard</h3>
            {employee.tenthStandard ? (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-lg font-medium text-gray-900">{employee.tenthStandard.schoolName || employee.tenthStandard.school || '-'}</p>
                  <p className="text-sm text-gray-500">School</p>
                </div>
                
                <div>
                  <p className="text-lg font-medium text-gray-900">
                    {employee.tenthStandard.month ? `${employee.tenthStandard.month} ` : ''}
                    {employee.tenthStandard.passingYear || '-'}
                  </p>
                  <p className="text-sm text-gray-500">Passing Year</p>
                </div>
                
                <div>
                  <p className="text-lg font-medium text-gray-900">{employee.tenthStandard.board || '-'}</p>
                  <p className="text-sm text-gray-500">Board</p>
                </div>
                
                <div>
                  <p className="text-lg font-medium text-gray-900">{employee.tenthStandard.marks || '-'}</p>
                  <p className="text-sm text-gray-500">Marks</p>
                </div>
                
                <div>
                  <p className="text-lg font-medium text-gray-900">{employee.tenthStandard.grade || '-'}</p>
                  <p className="text-sm text-gray-500">Grade</p>
                </div>
              </div>
            ) : (
              <div className="mb-4">
                <p className="text-gray-500 italic">No 10th standard details available</p>
              </div>
            )}
          </div>
          <div className=" border-gray-200 flex items-center justify-between gap-4">
            <p className="text-sm font-normal text-gray-700">
              Created By {createdByAdmin || 'Unknown'} On {employee.createdAt ? formatDateToDayMonYearWithTime(employee.createdAt) : '-'}
            </p>
            <p className="text-sm font-normal text-gray-700 text-right">
              Updated By {updatedByAdmin || 'Unknown'} On {employee.updatedAt ? formatDateToDayMonYearWithTime(employee.updatedAt) : '-'}
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
} 