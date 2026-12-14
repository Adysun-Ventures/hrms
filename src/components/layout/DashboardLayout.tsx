
import { ReactNode } from 'react';
import Sidebar from './Sidebar';
import EmployeeSidebar from './EmployeeSidebar';
import Header from './Header';
import SimpleBreadcrumb from '../ui/SimpleBreadcrumb';
import CompletionMeter from '../ui/CompletionMeter';
import AuthGuard from '../auth/AuthGuard';
import { useAuth } from '@/context/AuthContext';

interface BreadcrumbItem {
  label: string;
  href?: string;
  isCurrent?: boolean;
  employeeId?: string;
}

interface DashboardLayoutProps {
  children: ReactNode;
  breadcrumbItems?: BreadcrumbItem[];
  showBreadcrumb?: boolean;
  allowedUserTypes?: ('admin' | 'employee')[];
}

const DashboardLayout = ({ 
  children, 
  breadcrumbItems = [],
  showBreadcrumb = true,
  allowedUserTypes = ['admin', 'employee']
}: DashboardLayoutProps) => {
  const { currentUserData } = useAuth();
  const isEmployee = currentUserData?.userType === 'employee';

  return (
    <AuthGuard allowedUserTypes={allowedUserTypes}>
      <div className="app-shell min-h-screen bg-slate-50 text-slate-800">
        {isEmployee ? <EmployeeSidebar /> : <Sidebar />}
        <Header />
        <main className="pt-16 lg:pl-[var(--sidebar-w)] min-h-screen">
          <div className="p-3 md:p-4">
            {showBreadcrumb && (
              <div className="flex items-center justify-between gap-3 mb-3 empty:hidden">
                {breadcrumbItems.length > 0 && <SimpleBreadcrumb items={breadcrumbItems} />}
                <CompletionMeter />
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </AuthGuard>
  );
};

export default DashboardLayout; 