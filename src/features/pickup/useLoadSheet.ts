import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from 'expo-router';

import { useToken } from '@/features/auth';
import { ApiError, useOneAtATime } from '@/shared/api';
import { sharePdf } from '@/shared/files';
import { dayIn } from '@/shared/format';

import { pickupApi } from './api';
import { type Sheet, type SheetNews, useSheetNews } from './sheetNews';

type Courier = { id: string; name: string };
type Store = { id: string; timezone: string };

// The server gives these only when it is certain that nothing was made.
const nothingMade = new Set(['refused', 'forbidden', 'rate-limited', 'unauthorized']);
const isUnclear = (error: Error) => !(error instanceof ApiError) || !nothingMade.has(error.kind);

function failureOf(error: Error, courier: string) {
  if (!isUnclear(error)) return { title: 'Load sheet not made', text: error.message };
  const reason = error.message.replace(/[.\s]*$/, '.');
  const text = `${reason} The load sheet may still have been made, so ask ${courier} before you make another.`;
  return { title: 'Check this load sheet', text };
}

function withSheet(before: SheetNews, title: string, pdf: Uint8Array, tracking: string[]) {
  const number = (before.sheet?.number ?? 0) + 1;
  return {
    // Numbered, as another app may still be reading the one before.
    sheet: { number, count: tracking.length, name: `${title}-${number}`, pdf },
    made: [...new Set([...before.made, ...tracking])],
    unclear: before.unclear.filter((parcel) => !tracking.includes(parcel)),
  };
}

/** Opens the phone's menu for a load sheet. */
function useShareSheet() {
  const navigation = useNavigation();
  return useOneAtATime(({ name, pdf }: Sheet) => sharePdf(name, pdf, () => navigation.isFocused()));
}

/** Makes load sheets with a courier, one at a time, also when the screen is left meanwhile. */
export function useLoadSheet(store: Store, courier: Courier, reload: () => Promise<unknown>) {
  const token = useToken();
  const queryClient = useQueryClient();
  const { news, report } = useSheetNews(store.id, courier.id);
  const share = useShareSheet();
  const mutationKey = ['load-sheet', store.id, courier.id];

  const { mutate } = useMutation({
    mutationKey,
    mutationFn: (tracking: string[]) => pickupApi.makeSheet(token, courier.id, tracking),
    onSuccess: (pdf, tracking) => {
      const day = dayIn(store.timezone, new Date());
      const { sheet } = report((before) =>
        withSheet(before, `load-sheet-${courier.id}-${day}`, pdf, tracking),
      );
      if (sheet) share.run(sheet);
      void reload();
    },
    onError: (error, tracking) => {
      const failure = failureOf(error, courier.name);
      const mayBeOnOne = isUnclear(error) ? tracking : [];
      report((before) => ({ ...before, failure, unclear: [...before.unclear, ...mayBeOnOne] }));
      // Waited for: the next sheet has to start from what is true now.
      return reload();
    },
  });

  // Asked of the client, as the sheet may have been started before the screen was left.
  const make = (tracking: string[]) => {
    if (!queryClient.isMutating({ mutationKey })) mutate(tracking);
  };
  return { make, making: useIsMutating({ mutationKey }) > 0, news, share };
}

export type LoadSheets = ReturnType<typeof useLoadSheet>;
