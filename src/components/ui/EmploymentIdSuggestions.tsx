import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getFreeEmploymentIds } from '@/utils/firebaseUtils';
import { toastError } from '@/lib/errorCode';

const KEY = ['freeEmploymentIds'];

/** "Gen New": fills the input with an unused ID and refreshes the 4 suggestions. */
export function useGenNewEmploymentId(onPick: (id: string) => void) {
  const queryClient = useQueryClient();
  return async () => {
    try {
      const [next, ...rest] = await getFreeEmploymentIds(5);
      if (!next) return toast.error('No unused Employment ID left');
      onPick(next);
      queryClient.setQueryData(KEY, rest);
    } catch (e) {
      toastError('EMPL-ID-GEN', e, 'Could not generate Employment ID. Try again.');
    }
  };
}

/** Unused Employment IDs as links under the input; click one to fill it. */
export default function EmploymentIdSuggestions({ onPick }: { onPick: (id: string) => void }) {
  const { data: ids = [] } = useQuery({ queryKey: KEY, queryFn: () => getFreeEmploymentIds(4), staleTime: Infinity, gcTime: 0 });
  if (!ids.length) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs">
      {ids.map((id) => (
        <button key={id} type="button" onClick={() => onPick(id)} className="text-blue-600 hover:underline">
          {id}
        </button>
      ))}
    </div>
  );
}
