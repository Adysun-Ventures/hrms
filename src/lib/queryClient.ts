import { QueryClient } from '@tanstack/react-query';

let queryClient: QueryClient | undefined;

export const getQueryClient = () => {
  queryClient ??= new QueryClient({
    defaultOptions: {
      queries: {
        // Every write invalidates its collection (markStale in firebaseUtils), so cached lists can
        // live longer: revisiting a screen within 5 min costs no reads.
        gcTime: 30 * 60 * 1000,
        staleTime: 5 * 60 * 1000,
        retry: 3,
        refetchOnMount: true,
        // Each Firestore read is billed; tab switches shouldn't re-read every active query.
        refetchOnWindowFocus: false,
        notifyOnChangeProps: ['data', 'error'],
      },
      mutations: {
        retry: 1,
      },
    },
  });
  return queryClient;
};
