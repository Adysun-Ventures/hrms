
import { useState, useEffect } from 'react';
import FieldError from '@/components/ui/FieldError';
import { V } from '@/utils/validation';
import { useRouter } from '@/lib/navigation';
import { useForm, Controller } from 'react-hook-form';
import { FaBroom } from 'react-icons/fa6';
import { FiCheckCircle, FiPlus, FiRefreshCw, FiX } from 'react-icons/fi';
import EmployeeLayout from '@/components/layout/EmployeeLayout';
import { useAuth, withoutSecrets } from '@/context/AuthContext';
import toast, { Toaster } from 'react-hot-toast';
import { updateUserProfile } from '@/utils/profileUtils';
import { updateEmployeeSelf, getEmployeeSelf, validatePANFormat, checkPANExistsAnywhere, getEmployeeSelfEmployment } from '@/utils/firebaseUtils';
import { Employee, Employment } from '@/types';
import TableHeader from '@/components/ui/TableHeader';
import { toTitleCase } from '@/utils/stringUtils';
import CustomDateInput from '@/components/ui/CustomDateInput';
import { toastError } from '@/lib/errorCode';


interface EmploymentFormData extends Omit<Employment, 'id' | 'benefits' | 'relievingCtc'> {
  
}


export default function EditEmployeeProfilePage() {
    const { currentUserData, currentEmployee } = useAuth();
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [sameAsCurrentAddress, setSameAsCurrentAddress] = useState(false);
    const [, ] = useState<Employee[]>([]);
    const [employmentData, setEmploymentData] = useState<Employment[]>([]);

    const [educationEntries, setEducationEntries] = useState<Array<{
        id: string;
        type: '12th' | 'diploma';
    }>>([
        { id: crypto.randomUUID(), type: '12th' }
    ]);

    const { register, handleSubmit, formState: { errors }, reset, watch, setValue, control } = useForm<Omit<Employee, 'id'> & { confirmPassword?: string }>();
    const currentAddressValue = watch('currentAddress');
    const {
  formState: { errors: employmentErrors },
  reset: employmentReset
} = useForm<EmploymentFormData>();


    // Redirect if not authenticated or not an employee
    useEffect(() => {
        if (!currentUserData || currentUserData.userType !== 'employee') {
            router.push('/login');
        }
    }, [currentUserData, router]);

    useEffect(() => {
      const fetchData = async () => {
        if (!currentUserData?.id) return;
    
        try {
          const [, employment] = await Promise.all([
            getEmployeeSelf(currentUserData.id),
            getEmployeeSelfEmployment(currentUserData.id)
          ]);
    
          
          
          setEmploymentData(employment);
    
        } catch (err) {
          console.error(err);
        }
      };
    
      fetchData();
    }, [currentUserData?.id]);

    

    useEffect(() => {
  if (employmentData?.length > 0) {
    employmentReset(employmentData[0]);
  }
}, [employmentData, employmentReset]);


    // Helper functions for managing education entries
    const canAddEntry = () => {
        if (educationEntries.length >= 2) return false; // Max 2 entries
        
        const has12th = educationEntries.some(e => e.type === '12th');
        const hasDiploma = educationEntries.some(e => e.type === 'diploma');
        
        return !(has12th && hasDiploma); // Can add only if both not present
    };

    const getNextEntryType = (): '12th' | 'diploma' => {
        const has12th = educationEntries.some(e => e.type === '12th');
        return has12th ? 'diploma' : '12th';
    };

    const canToggleType = (id: string, newType: '12th' | 'diploma'): boolean => {
        return !educationEntries.some(e => e.id !== id && e.type === newType);
    };

    const addEducationEntry = () => {
        if (!canAddEntry()) {
            toast.error('Maximum 2 entries allowed (one 12th and one Diploma)');
            return;
        }
        
        setEducationEntries([
            ...educationEntries,
            { id: crypto.randomUUID(), type: getNextEntryType() }
        ]);
    };

    const removeEducationEntry = (id: string) => {
        if (educationEntries.length > 1) {
            setEducationEntries(educationEntries.filter(entry => entry.id !== id));
        }
    };

    const toggleEducationType = (id: string) => {
        const entry = educationEntries.find(e => e.id === id);
        if (!entry) return;
        
        const newType = entry.type === '12th' ? 'diploma' : '12th';
        
        if (!canToggleType(id, newType)) {
            toast.error(`You already have a ${newType === '12th' ? '12th Standard' : 'Diploma'} entry. Please remove it first.`);
            return;
        }
        
        setEducationEntries(educationEntries.map(entry => 
            entry.id === id 
                ? { ...entry, type: newType }
                : entry
        ));
    };

    const handleCleanSection = (section: 'personal' | 'educational' | 'contact' | 'identification') => {
        if (section === 'personal') {
            setValue('name', '' as any);
            setValue('dateOfBirth', '' as any);
            setValue('bloodGroup', '' as any);
            setValue('homeTown', '' as any);
            setValue('email', '' as any);
            setValue('currentAddress', '' as any);
            setValue('permanentAddress', '' as any);
            setValue('panCard', '' as any);
            setValue('aadharCard', '' as any);
            setSameAsCurrentAddress(false);
            return;
        }

        if (section === 'contact') {
            setValue('email', '' as any);
            setValue('currentAddress', '' as any);
            setValue('permanentAddress', '' as any);
            setSameAsCurrentAddress(false);
            return;
        }

        if (section === 'identification') {
            setValue('aadharCard', '' as any);
            setValue('panCard', '' as any);
            setValue('drivingLicense', '' as any);
            return;
        }

        setEducationEntries([{ id: crypto.randomUUID(), type: '12th' }]);
        setValue('secondaryEducation', [] as any);
        setValue('graduationData' as any, {} as any);
        setValue('postGraduationData' as any, {} as any);
    };

    // Initialize form data
    useEffect(() => {
        const fetchEmployeeData = async () => {
            if (currentUserData && currentEmployee) {
                try {
                    // Fetch full employee data including password
                    const emp = await getEmployeeSelf(currentUserData.id);
            const currentAddr = emp.currentAddress || '';
            const permanentAddr = emp.permanentAddress || '';
            const addressesMatch = currentAddr === permanentAddr;

                    // Initialize education entries from employee data
                    if (emp.secondaryEducation && emp.secondaryEducation.length > 0) {
                        setEducationEntries(
                            emp.secondaryEducation.map((entry: any) => ({
                                id: entry.id || crypto.randomUUID(),
                                type: entry.type,
                            }))
                        );
                        
                        // Set form values
                        reset({
                            ...emp,
                            secondaryEducation: emp.secondaryEducation,
                        });
                    } else {
                        // Default to one entry if none exists
                        setEducationEntries([{ id: crypto.randomUUID(), type: '12th' }]);
                        
                        // Reset form with all employee data except id and audit fields
                        // eslint-disable-next-line @typescript-eslint/no-unused-vars
                        const { id: _id, createdAt: _createdAt, createdBy: _createdBy, updatedAt: _updatedAt, updatedBy: _updatedBy, ...rest } = emp;
                        reset({
                            ...rest,
                        });
                    }
            setSameAsCurrentAddress(addressesMatch);
                } catch (error) {
                    console.error('Error fetching employee data:', error);
                    toastError('ME-PROFILE-LOAD', error, 'Failed to load employee data');
                }
            }
        };

        fetchEmployeeData();
    }, [currentUserData, currentEmployee, reset]);

    useEffect(() => {
        if (sameAsCurrentAddress) {
            setValue('permanentAddress', currentAddressValue || '');
        }
    }, [sameAsCurrentAddress, currentAddressValue, setValue]);

    


    const handleSameAsCurrentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const checked = e.target.checked;
        setSameAsCurrentAddress(checked);
        if (checked) {
            setValue('permanentAddress', currentAddressValue || '');
        }
    };

    const onSubmit = async (data: Omit<Employee, 'id'> & { confirmPassword?: string }) => {
        if (!currentUserData || !currentEmployee) return;

        setIsSubmitting(true);
        toast.loading('Updating profile...', { id: 'updateProfile' });

        try {
            // Validate PAN card if provided
            if (data.panCard && data.panCard.trim()) {
                if (!validatePANFormat(data.panCard)) {
                    throw new Error('Please enter a valid PAN number (e.g., ABCDE1234F)');
                }

                // Check if PAN already exists with another user
                const panExists = await checkPANExistsAnywhere(data.panCard.toUpperCase());
                if (panExists) {
                    // Get the current employee's PAN to see if it's the same
                    const currentEmployeeData = await getEmployeeSelf(currentUserData.id);
                    if (currentEmployeeData.panCard !== data.panCard.toUpperCase()) {
                        throw new Error('This PAN number is already registered with another user. Please use a different PAN or contact support.');
                    }
                }
            }

            // Transform education data to new structure
            const secondaryEducation = educationEntries.map((entry, index) => ({
                id: entry.id,
                type: entry.type,
                twelthData: entry.type === '12th' 
                    ? data.secondaryEducation?.[index]?.twelthData 
                    : undefined,
                diplomaData: entry.type === 'diploma' 
                    ? data.secondaryEducation?.[index]?.diplomaData 
                    : undefined,
            })).filter(entry => 
                // Only include entries with actual data
                (entry.twelthData && Object.values(entry.twelthData).some(v => v)) ||
                (entry.diplomaData && Object.values(entry.diplomaData).some(v => v))
            );

            // Basic profile (name, email). Phone is the login ID: admin-only, never sent from here.
            const basicProfileData = {
                name: toTitleCase(data.name?.trim()),
                email: data.email.trim(),
            };

            // Update basic profile using updateUserProfile
            await updateUserProfile(currentUserData.id, basicProfileData, 'employee');

            // Prepare additional data for updateEmployeeSelf
            const additionalData: any = {
                position: data.position?.trim(),
                department: data.department?.trim(),
                currentAddress: data.currentAddress?.trim(),
                permanentAddress: data.permanentAddress?.trim(),
                dateOfBirth: data.dateOfBirth,
                bloodGroup: data.bloodGroup?.trim(),
                homeTown: data.homeTown?.trim(),
                aadharCard: data.aadharCard?.trim(),
                drivingLicense: data.drivingLicense?.trim(),
                panCard: data.panCard ? data.panCard.toUpperCase().trim() : undefined,
                voterID: data.voterID?.trim(),
                graduation: data.graduation,
                secondaryEducation,
                tenthStandard: data.tenthStandard,
            };

            // Remove undefined values
            Object.keys(additionalData).forEach(key => {
                if (additionalData[key] === undefined) {
                    delete additionalData[key];
                }
            });

            // Update additional fields using updateEmployeeSelf
            if (Object.keys(additionalData).length > 0) {
                await updateEmployeeSelf(currentUserData.id, additionalData);
            }

            // Fetch updated employee data from Firebase
            const updatedEmployeeData = await getEmployeeSelf(currentUserData.id);

            // Update localStorage with fresh data from Firebase
            const storedData = localStorage.getItem('employeeData');
            if (storedData) {
                const userData = JSON.parse(storedData);
                const mergedData = {
                    ...userData,
                    ...updatedEmployeeData,
                    name: basicProfileData.name,
                    email: basicProfileData.email,
                };
                localStorage.setItem('employeeData', JSON.stringify(withoutSecrets(mergedData)));
            }

            // Update fullEmployeeData in localStorage if it exists
            localStorage.setItem('fullEmployeeData', JSON.stringify(withoutSecrets(updatedEmployeeData)));

            // Dispatch custom event to notify Header and other components of profile update
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('profileUpdated'));
            }

            toast.success('Profile updated successfully!', { id: 'updateProfile' });

            // Navigate back to profile page
            router.push('/employee/profile');
        } catch (error) {
            console.error('Error updating profile:', error);
            const errorMessage = error instanceof Error ? error.message : 'Failed to update profile';
            toastError('ME-PROFILE-UPD', error, 'Failed to update profile', 'updateProfile');
            setIsSubmitting(false);
        }
    };

    const handleCancel = () => {
        router.push('/employee/profile');
    };

    const handleTopSaveClick = () => {
        void handleSubmit(onSubmit)();
    };

    // Show loading if no user data
    if (!currentUserData || !currentEmployee) {
        return (
            <EmployeeLayout>
                <div className="bg-white rounded-lg shadow-sm p-6">
                    <div className="animate-pulse space-y-4">
                        <div className="h-8 bg-gray-200 rounded w-1/3"></div>
                        <div className="space-y-2">
                            <div className="h-4 bg-gray-200 rounded"></div>
                            <div className="h-4 bg-gray-200 rounded w-2/3"></div>
                        </div>
                    </div>
                </div>
            </EmployeeLayout>
        );
    }

    return (
        <EmployeeLayout
            breadcrumbItems={[
                { label: 'Dashboard', href: '/employee-dashboard' },
                { label: 'My Profile', href: '/employee/profile' },
                { label: 'Edit Profile', isCurrent: true }
            ]}
        >
            <Toaster position="top-center" />

            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                <TableHeader
                    title="Edit Profile"
                    total={0}
                    active={0}
                    inactive={0}
                    searchValue=""
                    onSearchChange={() => { }}
                    searchPlaceholder=""
                    showStats={false}
                    showSearch={false}
                    showFilter={false}
                    headerClassName="px-6 py-6"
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
                    backButton={{
                        href: '/employee/profile',
                        label: 'Back'
                    }}
                    actionButtons={[
                        {
                            label: isSubmitting ? 'Saving...' : 'Save',
                            icon: <FiCheckCircle />,
                            variant: 'success',
                            onClick: handleTopSaveClick,
                            disabled: isSubmitting,
                        }
                    ]}
                />

                <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6">
                    {/* Personal Details Section */}
                    {/* <div className="bg-gray-100 p-4 mb-4 rounded-lg"> */}
                        <div className="flex items-center justify-between mb-2">
                            <h2 className="text-lg font-semibold text-gray-800 border-l-4 border-blue-500 pl-2">Personal Details</h2>
                            <button
                                type="button"
                                onClick={() => handleCleanSection('personal')}
                                className="inline-flex items-center gap-2 px-3 py-1 text-sm rounded-full border border-gray-300 text-gray-700 bg-transparent hover:bg-gray-50"
                            >
                                <FaBroom className="w-4 h-4" />
                                Clear
                            </button>
                        </div>
                        <div className="mb-4">
                            <h3 className="text-md font-medium text-gray-700 mb-3 border-l-2 border-green-500 pl-2">Basic Information</h3>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                        <span className="text-red-500">*</span> Full Name
                                </label>
                                <input
                                    type="text"
                                        placeholder="First Middle Last"
                                        {...register('name', {
                                            required: 'Name is required',
                                            minLength: { value: 2, message: 'Name must be at least 2 characters' },
                                            maxLength: { value: 50, message: 'Name cannot exceed 50 characters' }
                                        })}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                />
                                {errors.name && (
                                        <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
                                )}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Date of Birth
                                </label>
                                <Controller
                                    name="dateOfBirth"
                                    control={control}
                                    rules={{
                                        validate: {
                                            notFuture: (value) => {
                                                if (!value) return true;
                                                const selectedDate = new Date(value);
                                                const maxValidDate = new Date("2025-12-31");
                                                maxValidDate.setHours(23, 59, 59, 999);
                                                if (selectedDate > maxValidDate) {
                                                    return 'Date of Birth cannot be after 2025';
                                                }
                                                return true;
                                            },
                                            validDate: (value) => {
                                                if (!value) return true;
                                                const date = new Date(value);
                                                return !isNaN(date.getTime()) || 'Please enter a valid date';
                                            }
                                        }
                                    }}
                                    render={({ field }) => (
                                        <CustomDateInput
                                            name="dateOfBirth"
                                            value={field.value}
                                            onChange={field.onChange}
                                            max="2025-12-31"
                                            placeholder="DD/MM/YYYY"
                                            className="px-3 py-2"
                                        />
                                    )}
                                />
                                    {errors.dateOfBirth && (
                                        <p className="mt-1 text-sm text-red-600">{errors.dateOfBirth.message}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group</label>
                                    <select
                                        {...register('bloodGroup')}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    >
                                        <option value="">Select blood group</option>
                                        <option value="A+">A+</option>
                                        <option value="A-">A-</option>
                                        <option value="B+">B+</option>
                                        <option value="B-">B-</option>
                                        <option value="O+">O+</option>
                                        <option value="O-">O-</option>
                                        <option value="AB+">AB+</option>
                                        <option value="AB-">AB-</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Home Town</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Pune"
                                        {...register('homeTown', {
                                            maxLength: { value: 50, message: 'Home town cannot exceed 50 characters' }
                                        })}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                />
                                    {errors.homeTown && (
                                        <p className="mt-1 text-sm text-red-600">{errors.homeTown.message}</p>
                                )}
                                </div>
                            </div>
                            </div>

                        {/* Contact Information */}
                        <div className="mb-4">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-md font-medium text-gray-700 border-l-2 border-green-500 pl-2">Contact Information</h3>
                                    <button
                                        type="button"
                                        onClick={() => handleCleanSection('contact')}
                                        className="inline-flex items-center gap-2 px-3 py-1 text-sm rounded-full border border-gray-300 text-gray-700 bg-transparent hover:bg-gray-50"
                                    >
                                        <FaBroom className="w-4 h-4" />
                                        Clear
                                    </button>
                            </div>
                            
                            {/* Row 1: Phone & Email */}
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Mobile No.
                                    </label>
                                    <input placeholder="10-digit mobile"
                                        type="tel"
                                        readOnly
                                        disabled
                                        title="Contact HR to change your mobile number"
                                        {...register('phone')}
                                        className="w-full px-3 py-2 border rounded-md bg-gray-100 text-gray-600 cursor-not-allowed"
                                    />
                                    <p className="mt-1 text-xs text-gray-500">Contact HR to change your mobile number.</p>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        <span className="text-red-500 mr-1">*</span> Email
                                    </label>
                                    <input
                                        type="email"
                                        placeholder="name@example.com"
                                        {...register('email', {
                                            required: 'Email is required',
                                            pattern: { value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i, message: 'Invalid email address' }
                                        })}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
                                    {errors.email && (
                                        <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
                                    )}
                                </div>
                            </div>

                            {/* Row 2: Current & Permanent Address */}
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
                                <div className="md:col-span-2">
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        <span className="text-red-500 mr-1">*</span> Current Address
                                    </label>
                                    <textarea
                                        placeholder="House, street, city"
                                        {...register('currentAddress', { required: 'Current address is required' })}
                                        rows={2}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="block text-sm font-medium text-gray-700">
                                            <span className="text-red-500 mr-1">*</span> Permanent Address
                                        </label>
                                        <label htmlFor="sameAsCurrentAddress" className="flex items-center text-sm text-gray-700">
                                            <input
                                                id="sameAsCurrentAddress"
                                                type="checkbox"
                                                checked={sameAsCurrentAddress}
                                                onChange={handleSameAsCurrentChange}
                                                className="h-4 w-4 text-blue-600 border-gray-300 rounded mr-2"
                                            />
                                            Same as current
                                        </label>
                                    </div>
                                    <textarea
                                        placeholder="House, street, city"
                                        {...register('permanentAddress', { required: 'Permanent address is required' })}
                                        rows={2}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black disabled:bg-gray-100 disabled:text-gray-500"
                                        readOnly={sameAsCurrentAddress}
                                        disabled={sameAsCurrentAddress}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Identification Documents */}
                        <div className="mb-4">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-md font-medium text-gray-700 border-l-2 border-green-500 pl-2">Identification Documents</h3>
                                    <button
                                        type="button"
                                        onClick={() => handleCleanSection('identification')}
                                        className="inline-flex items-center gap-2 px-3 py-1 text-sm rounded-full border border-gray-300 text-gray-700 bg-transparent hover:bg-gray-50"
                                    >
                                        <FaBroom className="w-4 h-4" />
                                        Clear
                                    </button>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Aadhaar No.
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="12-digit Aadhaar"
                                        {...register('aadharCard', {
                                            pattern: { value: /^\d{12}$/, message: 'Please enter a valid 12-digit Aadhar number' }
                                        })}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
                                    {errors.aadharCard && (
                                        <p className="mt-1 text-sm text-red-600">{errors.aadharCard.message}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Driving License</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. MH1220110012345"
                                        {...register('drivingLicense', V.drivingLicense)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="drivingLicense" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        PAN
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="ABCDE1234F"
                                        {...register('panCard', {
                                            setValueAs: (value) => String(value || '').trim().toUpperCase(),
                                            pattern: { value: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, message: 'Please enter a valid PAN number (e.g., ABCDE1234F)' }
                                        })}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
                                    {errors.panCard && (
                                        <p className="mt-1 text-sm text-red-600">{errors.panCard.message}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Voter ID
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. ABC1234567"
                                        {...register('voterID', V.voterID)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="voterID" />
                                </div>
                            </div>
                        </div>
                    

                    {/* Educational Details Section */}
                    <div className="mb-4">
                        <div className="flex items-center justify-between mb-2">
                            <h2 className="text-lg font-semibold text-gray-800 border-l-4 border-blue-500 pl-2">Educational Details</h2>
                            <button
                                type="button"
                                onClick={() => handleCleanSection('educational')}
                                className="inline-flex items-center gap-2 px-3 py-1 text-sm rounded-full border border-gray-300 text-gray-700 bg-transparent hover:bg-gray-50"
                            >
                                <FaBroom className="w-4 h-4" />
                                Clear
                            </button>
                        </div>
                        {/* Higher Education */}
                        <div className="mb-4">
                            <h3 className="text-md font-medium text-gray-700 mb-3 border-l-2 border-green-500 pl-2">Higher Education</h3>
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Degree</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. B.Tech"
                                        {...register('graduation.degree', V.text100)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="graduation.degree" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Computer"
                                        {...register('graduation.branch', V.text100)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="graduation.branch" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
                                    <select
                                        {...register('graduation.month')}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    >
                                        <option value="">Select Month</option>
                                        <option value="January">January</option>
                                        <option value="February">February</option>
                                        <option value="March">March</option>
                                        <option value="April">April</option>
                                        <option value="May">May</option>
                                        <option value="June">June</option>
                                        <option value="July">July</option>
                                        <option value="August">August</option>
                                        <option value="September">September</option>
                                        <option value="October">October</option>
                                        <option value="November">November</option>
                                        <option value="December">December</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Passing Year</label>
                                    <input
                                        type="text"
                                        placeholder="YYYY"
                                        {...register('graduation.passingYear', {
                                            pattern: { value: /^(19|20)\d{2}$/, message: 'Enter a valid 4-digit year' }
                                        })}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
                                    {errors.graduation?.passingYear && (
                                        <p className="mt-1 text-sm text-red-600">{errors.graduation.passingYear.message}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">College Name</label>
                                    <input
                                        type="text"
                                        placeholder="College name"
                                        {...register('graduation.collegeName', V.text100)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="graduation.collegeName" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">University Name</label>
                                    <input
                                        type="text"
                                        placeholder="University name"
                                        {...register('graduation.universityName', V.text100)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="graduation.universityName" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Marks</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 8.5 or 75%"
                                        {...register('graduation.marks', V.marks)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="graduation.marks" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Grade</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. A+"
                                        {...register('graduation.grade', V.grade)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="graduation.grade" />
                                </div>
                            </div>
                        </div>

                        {/* Dynamic Education Entries */}
                        <div className="mb-4">
                            {educationEntries.map((entry, index) => (
                                <div key={entry.id} className="mb-6 pb-6 border-b border-gray-200 last:border-b-0">
                                    {/* Header with Dynamic Title and Conditional Toggle */}
                                    <div className="flex items-center justify-between mb-3">
                                        <h3 className="text-md font-medium text-gray-700 border-l-2 border-green-500 pl-2">
                                            {index === 0
                                                ? "12th or Diploma"
                                                : entry.type === '12th'
                                                    ? "12th Standard"
                                                    : "Diploma"
                                            }
                                            {index > 0 && ` (Entry ${index + 1})`}
                                        </h3>
                                        
                                        <div className="flex items-center gap-3">
                                            {/* Toggle - ONLY show for first entry */}
                                            {index === 0 && (
                                                <div className="flex items-center space-x-2">
                                                    <span className={`text-sm font-medium ${entry.type === '12th' ? 'text-blue-600' : 'text-gray-500'}`}>
                                                        12th
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleEducationType(entry.id)}
                                                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                                                            entry.type === 'diploma' ? 'bg-blue-600' : 'bg-gray-200'
                                                        }`}
                                                    >
                                                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                                            entry.type === 'diploma' ? 'translate-x-6' : 'translate-x-1'
                                                        }`} />
                                                    </button>
                                                    <span className={`text-sm font-medium ${entry.type === 'diploma' ? 'text-blue-600' : 'text-gray-500'}`}>
                                                        Diploma
                                                    </span>
                                                </div>
                                            )}
                                            
                                            {/* Add Button - only show if can add more */}
                                            {index === educationEntries.length - 1 && canAddEntry() && (
                                                <button
                                                    type="button"
                                                    onClick={addEducationEntry}
                                                    className="p-2 bg-white text-green-600 rounded-full hover:bg-green-50 transition-colors border border-green-300"
                                                    title={`Add ${getNextEntryType() === '12th' ? '12th Standard' : 'Diploma'} entry`}
                                                >
                                                    <FiPlus className="w-4 h-4" />
                                                </button>
                                            )}
                                            
                                            {/* Remove Button (hide on first entry) */}
                                            {index > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeEducationEntry(entry.id)}
                                                    className="p-2 bg-white text-red-600 rounded-full hover:bg-red-50 transition-colors border border-red-300"
                                                    title="Remove this entry"
                                                >
                                                    <FiX className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Form Fields */}
                                    {entry.type === '12th' && (
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. Science"
                                                    {...register(`secondaryEducation.${index}.twelthData.branch`, V.text100)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
<FieldError errors={errors} name={`secondaryEducation.${index}.twelthData.branch`} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
                                                <select
                                                    {...register(`secondaryEducation.${index}.twelthData.month`)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                >
                                                    <option value="">Select Month</option>
                                                    <option value="January">January</option>
                                                    <option value="February">February</option>
                                                    <option value="March">March</option>
                                                    <option value="April">April</option>
                                                    <option value="May">May</option>
                                                    <option value="June">June</option>
                                                    <option value="July">July</option>
                                                    <option value="August">August</option>
                                                    <option value="September">September</option>
                                                    <option value="October">October</option>
                                                    <option value="November">November</option>
                                                    <option value="December">December</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Passing Year</label>
                                                <input
                                                    type="text"
                                                    placeholder="YYYY"
                                                    {...register(`secondaryEducation.${index}.twelthData.passingYear`, {
                                                        pattern: { value: /^(19|20)\d{2}$/, message: 'Enter a valid 4-digit year' }
                                                    })}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
                                                {errors.secondaryEducation?.[index]?.twelthData?.passingYear && (
                                                    <p className="mt-1 text-sm text-red-600">{errors.secondaryEducation[index].twelthData.passingYear.message}</p>
                                                )}
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">School Name</label>
                                                <input
                                                    type="text"
                                                    placeholder="School name"
                                                    {...register(`secondaryEducation.${index}.twelthData.schoolName`, V.text100)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
<FieldError errors={errors} name={`secondaryEducation.${index}.twelthData.schoolName`} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Board</label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. CBSE"
                                                    {...register(`secondaryEducation.${index}.twelthData.board`, V.text50)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
<FieldError errors={errors} name={`secondaryEducation.${index}.twelthData.board`} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Marks</label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. 75%"
                                                    {...register(`secondaryEducation.${index}.twelthData.marks`, V.marks)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
<FieldError errors={errors} name={`secondaryEducation.${index}.twelthData.marks`} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Grade</label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. A+"
                                                    {...register(`secondaryEducation.${index}.twelthData.grade`, V.grade)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
<FieldError errors={errors} name={`secondaryEducation.${index}.twelthData.grade`} />
                                            </div>
                                        </div>
                                    )}

                                    {entry.type === 'diploma' && (
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Diploma Name</label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. Diploma in IT"
                                                    {...register(`secondaryEducation.${index}.diplomaData.name`, V.text100)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
<FieldError errors={errors} name={`secondaryEducation.${index}.diplomaData.name`} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. Mechanical"
                                                    {...register(`secondaryEducation.${index}.diplomaData.branch`, V.text100)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
<FieldError errors={errors} name={`secondaryEducation.${index}.diplomaData.branch`} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
                                                <select
                                                    {...register(`secondaryEducation.${index}.diplomaData.month`)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                >
                                                    <option value="">Select Month</option>
                                                    <option value="January">January</option>
                                                    <option value="February">February</option>
                                                    <option value="March">March</option>
                                                    <option value="April">April</option>
                                                    <option value="May">May</option>
                                                    <option value="June">June</option>
                                                    <option value="July">July</option>
                                                    <option value="August">August</option>
                                                    <option value="September">September</option>
                                                    <option value="October">October</option>
                                                    <option value="November">November</option>
                                                    <option value="December">December</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Passing Year</label>
                                                <input
                                                    type="text"
                                                    placeholder="YYYY"
                                                    {...register(`secondaryEducation.${index}.diplomaData.passingYear`, {
                                                        pattern: { value: /^(19|20)\d{2}$/, message: 'Enter a valid 4-digit year' }
                                                    })}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
                                                {errors.secondaryEducation?.[index]?.diplomaData?.passingYear && (
                                                    <p className="mt-1 text-sm text-red-600">{errors.secondaryEducation[index].diplomaData.passingYear.message}</p>
                                                )}
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">College Name</label>
                                                <input
                                                    type="text"
                                                    placeholder="College name"
                                                    {...register(`secondaryEducation.${index}.diplomaData.collegeName`, V.text100)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
<FieldError errors={errors} name={`secondaryEducation.${index}.diplomaData.collegeName`} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Institute</label>
                                                <input
                                                    type="text"
                                                    placeholder="Institute name"
                                                    {...register(`secondaryEducation.${index}.diplomaData.institute`, V.text100)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
<FieldError errors={errors} name={`secondaryEducation.${index}.diplomaData.institute`} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Marks</label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. 75%"
                                                    {...register(`secondaryEducation.${index}.diplomaData.marks`, V.marks)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
<FieldError errors={errors} name={`secondaryEducation.${index}.diplomaData.marks`} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Grade</label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. A+"
                                                    {...register(`secondaryEducation.${index}.diplomaData.grade`, V.grade)}
                                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                                />
<FieldError errors={errors} name={`secondaryEducation.${index}.diplomaData.grade`} />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                            
                            {/* Visual Feedback Messages */}
                            {educationEntries.length >= 2 && (
                                <div className="text-sm text-gray-600 italic mt-2">
                                    ✓ Maximum entries reached (12th Standard + Diploma)
                                </div>
                            )}

                            {educationEntries.length === 1 && canAddEntry() && (
                                <div className="text-sm text-blue-600 italic mt-2">
                                    💡 You can add one more entry ({getNextEntryType() === '12th' ? '12th Standard' : 'Diploma'})
                                </div>
                            )}
                        </div>

                        {/* 10th Standard */}
                        <div className="mb-4">
                            <h3 className="text-md font-medium text-gray-700 mb-3 border-l-2 border-green-500 pl-2">10th Standard</h3>
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
                                    <select
                                        {...register('tenthStandard.month')}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    >
                                        <option value="">Select Month</option>
                                        <option value="January">January</option>
                                        <option value="February">February</option>
                                        <option value="March">March</option>
                                        <option value="April">April</option>
                                        <option value="May">May</option>
                                        <option value="June">June</option>
                                        <option value="July">July</option>
                                        <option value="August">August</option>
                                        <option value="September">September</option>
                                        <option value="October">October</option>
                                        <option value="November">November</option>
                                        <option value="December">December</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Passing Year</label>
                                    <input
                                        type="text"
                                        placeholder="YYYY"
                                        {...register('tenthStandard.passingYear', {
                                            pattern: { value: /^(19|20)\d{2}$/, message: 'Enter a valid 4-digit year' }
                                        })}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
                                    {errors.tenthStandard?.passingYear && (
                                        <p className="mt-1 text-sm text-red-600">{errors.tenthStandard.passingYear.message}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">School Name</label>
                                    <input
                                        type="text"
                                        placeholder="School name"
                                        {...register('tenthStandard.schoolName', V.text100)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="tenthStandard.schoolName" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Board</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. CBSE"
                                        {...register('tenthStandard.board', V.text50)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="tenthStandard.board" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Marks</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 75%"
                                        {...register('tenthStandard.marks', V.marks)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="tenthStandard.marks" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Grade</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. A+"
                                        {...register('tenthStandard.grade', V.grade)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="tenthStandard.grade" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Medium</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. English"
                                        {...register('tenthStandard.medium', V.letters)}
                                        className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    />
<FieldError errors={errors} name="tenthStandard.medium" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* <div className="bg-gray-50 p-4 rounded-lg mb-6">
              <h2 className="text-lg font-medium text-gray-800 mb-4 border-l-4 border-blue-500 pl-2">Salary Account and Bank Details</h2>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <span className="text-red-500 mr-1">*</span> Bank Name
                  </label>
                  <input
                    type="text"
                   defaultValue={employmentData?.[0]?.bankName || ''}
                    placeholder="e.g. HDFC Bank"
                    {...employmentRegister('bankName', {
                      required: 'Bank name is required'
                    })}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                  />
                  {errors.bankName && (
                    <p className="mt-1 text-sm text-red-600">{errors.bankName.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <span className="text-red-500 mr-1">*</span> Account No.
                  </label>
                  <input
                    type="text"
                    defaultValue={employmentData?.[0]?.accountNo || ''}
                    placeholder="9–18 digits"
                    {...employmentRegister('accountNo', {
                      required: 'Account number is required',
                      pattern: {
                        value: /^\d{9,18}$/,
                        message: 'Please enter a valid account number'
                      }
                    })}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                  />
                  {errors.accountNo && (
                    <p className="mt-1 text-sm text-red-600">{errors.accountNo.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <span className="text-red-500 mr-1">*</span> IFSC Code
                  </label>
                  <input
                    type="text"
                    defaultValue={employmentData?.[0]?.ifscCode || ''}
                    placeholder="e.g. HDFC0000001"
                    maxLength={11}
                    {...employmentRegister('ifscCode', {
                      required: 'IFSC code is required',
                      pattern: {
                        value: /^[A-Z]{4}0[A-Z0-9]{6}$/,
                        message: 'Invalid IFSC format. Must be 11 characters: 4 letters + 0 + 6 alphanumeric (e.g., HDFC0000001)'
                      }
                    })}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black uppercase"
                    style={{ textTransform: 'uppercase' }}
                  />
                  {errors.ifscCode && (
                    <p className="mt-1 text-sm text-red-600">{errors.ifscCode.message}</p>
                  )}
                  
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <span className="text-red-500 mr-1">*</span> PAN
                  </label>
                  <input
                    type="text"
                    
                    placeholder="ABCDE1234F"
                    {...employmentRegister('panNumber', {
                      required: 'PAN number is required',
                      pattern: {
                        value: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/,
                        message: 'Invalid PAN format. Must be 10 characters: 5 letters + 4 digits + 1 letter'
                      }
                    })}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                  />
                  {employmentErrors.panNumber && (
                    <p className="mt-1 text-sm text-red-600">{employmentErrors.panNumber.message}</p>
                  )}
                </div>
              </div>
            </div> */}

                    {/* Action Buttons */}
                    <div className="flex justify-between gap-3 pt-4 border-t border-gray-200">
                        <button
                            type="button"
                            onClick={handleCancel}
                            className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                            disabled={isSubmitting}
                        >
                            <FiX className="w-4 h-4" />
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            disabled={isSubmitting}
                        >
                            <FiCheckCircle className="w-4 h-4" />
                            {isSubmitting ? 'Saving...' : 'Save'}
                        </button>
                    </div>
                </form>
            </div>
        </EmployeeLayout>
    );
}
