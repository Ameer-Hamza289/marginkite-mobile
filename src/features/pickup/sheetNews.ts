import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';

export type Sheet = { number: number; count: number; name: string; pdf: Uint8Array };

/** What became of a courier's load sheets since the app was opened. */
export type SheetNews = {
  /** The last one that was made. */
  sheet?: Sheet;
  failure?: { title: string; text: string };
  /** The parcels that are on a sheet already. */
  made: string[];
  /** The parcels that may be on one: the courier's answer went wrong. */
  unclear: string[];
};

const none: SheetNews = { made: [], unclear: [] };

/** Kept outside the screen, so that leaving it does not hide that a sheet was made. */
export function useSheetNews(storeId: string, courier: string) {
  const queryClient = useQueryClient();
  const queryKey = ['load-sheets', storeId, courier];
  // Nothing is fetched: the query only holds what was reported.
  const { data = none } = useQuery<SheetNews>({
    queryKey,
    queryFn: skipToken,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const report = (change: (before: SheetNews) => SheetNews) => {
    const after = change(queryClient.getQueryData<SheetNews>(queryKey) ?? none);
    queryClient.setQueryData(queryKey, after);
    return after;
  };
  return { news: data, report };
}
