import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getEmployments, getEmployment, deleteEmployment, getEmploymentsByEmployee } from '@/utils/firebaseUtils';
import { queryKeys } from '@/lib/queryKeys';
import type { Employment } from '@/types';

// Employment hooks
export const useEmployments = (filters?: string) => {
  return useQuery({
    queryKey: queryKeys.employments.list(filters),
    queryFn: getEmployments,
  });
};

export const useEmployment = (id: string) => {
  return useQuery({
    queryKey: queryKeys.employments.detail(id),
    queryFn: () => getEmployment(id),
    enabled: !!id,
  });
};

const latestFirst = (rows: Employment[]) =>
  [...rows].sort(
    (a: any, b: any) =>
      new Date(b.startDate || b.joiningDate || 0).getTime() - new Date(a.startDate || a.joiningDate || 0).getTime()
  );

/**
 * One employee's employments. Served from the all-employments list when it's cached or loading
 * (Employees page renders ~5 of these per row), so N rows cost 0 extra reads instead of N queries.
 */
export const useEmploymentsByEmployee = (employeeId: string) => {
  const queryClient = useQueryClient();
  const listKey = queryKeys.employments.list();
  const fromList = (all?: Employment[]) => (all ? latestFirst(all.filter((e) => e.employeeId === employeeId)) : undefined);
  return useQuery({
    queryKey: queryKeys.employments.byEmployee(employeeId),
    queryFn: async () => {
      let all = queryClient.getQueryData<Employment[]>(listKey);
      if (!all && queryClient.isFetching({ queryKey: listKey })) {
        all = await queryClient.fetchQuery({ queryKey: listKey, queryFn: getEmployments }); // joins the in-flight read
      }
      return fromList(all) ?? getEmploymentsByEmployee(employeeId);
    },
    initialData: () => fromList(queryClient.getQueryData<Employment[]>(listKey)),
    initialDataUpdatedAt: () => queryClient.getQueryState(listKey)?.dataUpdatedAt,
    enabled: !!employeeId,
  });
};

export const useDeleteEmployment = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: deleteEmployment,
    onSuccess: () => {
      // Invalidate all employment lists
      queryClient.invalidateQueries({ queryKey: queryKeys.employments.lists() });
      // Also invalidate dashboard stats since employment count changed
    },
    onError: (error) => {
      console.error('Error deleting employment:', error);
    },
  });
}; 