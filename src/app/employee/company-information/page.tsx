
import EmployeeLayout from '@/components/layout/EmployeeLayout';
import { useRouter } from '@/lib/navigation';
import { FiChevronLeft, FiDownload } from 'react-icons/fi';
import toast, { Toaster } from 'react-hot-toast';

export default function EmployeeCompanyInformationPage() {
  const router = useRouter();
  const hardcodedContactReferences = [
    {
      role: 'Team Leader',
      name: 'Viraj Kadam',
      employeeId: 'ADV09',
      mobileNo: '8806431723',
      email: 'viraj.kadam@adysunventures.com',
      designation: 'Project Manager',
      location: 'Pune',
    },
    {
      role: 'Colleague 1',
      name: 'Rohit Kore',
      employeeId: 'ADV66',
      mobileNo: '8830500230',
      email: 'rohit.kore@adysunventures.com',
      designation: 'Sr. Software Engg',
      location: 'Pune',
    },
    {
      role: 'Colleague 2',
      name: 'Nagesh Chavan',
      employeeId: 'ADV47',
      mobileNo: '9834187607',
      email: 'nagesh.chavan@adysunventures.com',
      designation: 'Sr. Software Developer',
      location: 'Pune',
    },
    {
      role: 'Colleague 3',
      name: 'Niranjan Kapase',
      employeeId: 'ADV49',
      mobileNo: '9158217172',
      email: 'niranjan.kapase@adysunventures.com',
      designation: 'Sr. Backend Engg',
      location: 'Pune',
    },
  ];

  // Static company info currently used across the app.
  const company = {
    name: 'Adysun Ventures Pvt. Ltd.',
    website: 'adysunventures.com',
    mobile: '9579537523',
    email: 'info@adysunventures.com',
    establishmentDate: '27-Dec-2020', // Not available in codebase as a structured field yet.
    cin: 'U72900PN2020PTC196380',
    hrName: 'Prachi Jadhav',
    hrEmail: 'hr@adysunventures.com',
    puneAddress: `Adysun Ventures Pvt. Ltd.
Workplex, S no 47, Near Bhapkar Petrol Pump, Pune, Maharashtra - 411009`,
    mumbaiAddress: `Adysun Ventures Pvt. Ltd.
A2, 704, Kanchanpushp Society Kavesar, Thane West, Thane, Maharashtra - 400607`,
  };

  return (
    <EmployeeLayout
      breadcrumbItems={[
        { label: 'Dashboard', href: '/employee-dashboard' },
        { label: 'Company Information', isCurrent: true },
      ]}
    >
      <Toaster position="top-center" />
      <div className="pt-6 md:pt-6">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-5">
            <div className="grid grid-cols-4 gap-4 items-center">
              <button
                type="button"
                onClick={() => router.back()}
                className="justify-self-start inline-flex items-center justify-center gap-2 px-3 py-2 rounded-full border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 text-sm"
              >
                <FiChevronLeft className="w-4 h-4" />
                Back
              </button>

              <h1 className="col-span-2 text-center text-2xl font-bold text-gray-800">Company Information</h1>

              <button
                type="button"
                onClick={() =>
                  import('@/utils/companyInfoPdf')
                    .then((m) => m.downloadCompanyInfoPdf(company, hardcodedContactReferences))
                    .catch(() => toast.error('Could not create PDF'))
                }
                className="justify-self-end inline-flex items-center justify-center gap-2 px-3 py-2 rounded-full border border-blue-500 bg-white text-blue-500 hover:bg-blue-50 text-sm"
              >
                <FiDownload className="w-4 h-4" />
                Download PDF
              </button>
            </div>
          </div>

          <div className="px-6 py-6 space-y-6">
            {/* Section 1: Company Information */}
            <section>
              <h2 className="text-lg font-semibold text-gray-800 mb-4 border-l-4 border-blue-500 pl-2">
                Company Information
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="flex flex-col">
                  <p className="order-1 text-lg font-medium text-gray-900">{company.name}</p>
                  <p className="order-2 text-sm text-gray-500 mb-1">Company Name</p>
                </div>

                <div className="flex flex-col">
                  <a
                    href={`https://${company.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="order-1 text-lg font-medium text-blue-600 hover:text-blue-700 underline"
                  >
                    {company.website}
                  </a>
                  <p className="order-2 text-sm text-gray-500 mb-1">Website</p>
                </div>

                <div className="flex flex-col">
                  <p className="order-1 text-lg font-medium text-gray-900">{company.mobile}</p>
                  <p className="order-2 text-sm text-gray-500 mb-1">Mobile No</p>
                </div>

                <div className="flex flex-col">
                  <a
                    href={`mailto:${company.email}`}
                    className="order-1 text-lg font-medium text-blue-600 hover:text-blue-700 underline break-all"
                  >
                    {company.email}
                  </a>
                  <p className="order-2 text-sm text-gray-500 mb-1">Email id</p>
                </div>

                <div className="flex flex-col">
                  <p className="order-1 text-lg font-medium text-gray-900">{company.establishmentDate}</p>
                  <p className="order-2 text-sm text-gray-500 mb-1">Establishment Date</p>
                </div>

                <div className="flex flex-col">
                  <p className="order-1 text-lg font-medium text-gray-900">{company.cin}</p>
                  <p className="order-2 text-sm text-gray-500 mb-1">CIN</p>
                </div>
              </div>
            </section>

            <div className="border-t border-gray-200" />

            {/* Section 2: HR */}
            <section>
              <h2 className="text-lg font-semibold text-gray-800 mb-4 border-l-4 border-green-500 pl-2">
                HR
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="flex flex-col">
                  <p className="order-1 text-lg font-medium text-gray-900">{company.hrName}</p>
                  <p className="order-2 text-sm text-gray-500 mb-1">Name</p>
                </div>
                <div className="flex flex-col">
                  <p className="order-1 text-lg font-medium text-gray-900">{company.mobile}</p>
                  <p className="order-2 text-sm text-gray-500 mb-1">Mobile No</p>
                </div>
                <div className="flex flex-col">
                  <a
                    href={`mailto:${company.hrEmail}`}
                    className="order-1 text-lg font-medium text-blue-600 hover:text-blue-700 underline break-all"
                  >
                    {company.hrEmail}
                  </a>
                  <p className="order-2 text-sm text-gray-500 mb-1">Email</p>
                </div>
              </div>
            </section>

            <div className="border-t border-gray-200" />

            {/* Section 3: Company Address */}
            <section>
              <h2 className="text-lg font-semibold text-gray-800 mb-4 border-l-4 border-purple-500 pl-2">
                Company Address
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="md:col-span-2 flex flex-col">
                  <address className="order-1 not-italic text-gray-700 text-sm leading-relaxed whitespace-pre-line">
                    {company.puneAddress}
                  </address>
                  <p className="order-2 font-semibold text-gray-900 mb-3">Pune Office (Head Office)</p>
                </div>

                <div className="md:col-span-2 flex flex-col">
                  <address className="order-1 not-italic text-gray-700 text-sm leading-relaxed whitespace-pre-line">
                    {company.mumbaiAddress}
                  </address>
                  <p className="order-2 font-semibold text-gray-900 mb-3">Mumbai Office</p>
                </div>
              </div>
            </section>

            <div className="border-t border-gray-200" />

            {/* Section 4: Contact Reference */}
            <section>
              <h2 className="text-lg font-semibold text-gray-800 mb-4 border-l-4 border-orange-500 pl-2">
                Contact Reference
              </h2>
              <div className="overflow-x-auto rounded-sm border border-gray-200 bg-white">
                <table className="w-full min-w-[680px] border-collapse text-sm text-gray-900">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="border border-gray-200 px-3 py-2 text-left font-semibold">Role</th>
                      <th className="border border-gray-200 px-3 py-2 text-left font-semibold">Name</th>
                      <th className="border border-gray-200 px-3 py-2 text-left font-semibold">Employee Id</th>
                      <th className="border border-gray-200 px-3 py-2 text-left font-semibold">Mobile No</th>
                      <th className="border border-gray-200 px-3 py-2 text-left font-semibold">Email</th>
                      <th className="border border-gray-200 px-3 py-2 text-left font-semibold">Designation</th>
                      <th className="border border-gray-200 px-3 py-2 text-left font-semibold">Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hardcodedContactReferences.map((r) => (
                      <tr key={r.role}>
                        <th scope="row" className="border border-gray-200 px-3 py-2 text-left font-medium bg-gray-50/80 whitespace-nowrap">
                          {r.role}
                        </th>
                        <td className="border border-gray-200 px-3 py-2">{r.name || '-'}</td>
                        <td className="border border-gray-200 px-3 py-2">{r.employeeId || '-'}</td>
                        <td className="border border-gray-200 px-3 py-2">{r.mobileNo || '-'}</td>
                        <td className="border border-gray-200 px-3 py-2">{r.email || '-'}</td>
                        <td className="border border-gray-200 px-3 py-2">{r.designation || '-'}</td>
                        <td className="border border-gray-200 px-3 py-2">{r.location || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      </div>
    </EmployeeLayout>
  );
}
