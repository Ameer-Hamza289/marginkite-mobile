import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { useToken } from '@/features/auth';
import { requestPdf } from '@/shared/api';
import { sharePdf } from '@/shared/files';

import type { FileLabel } from './label';

const mutationKey = ['label'];
// The server asks the courier for it, which can take a while.
const TIMEOUT_MS = 45_000;

/** Whether the screen is still there: a label must not pop up over another one, or after logging out. */
function useIsShown() {
  const isShown = useRef(false);
  useEffect(() => {
    isShown.current = true;
    return () => {
      isShown.current = false;
    };
  }, []);
  return isShown;
}

/** Fetches the label of a parcel and hands it to the phone, one at a time. */
export function useFileLabel() {
  const token = useToken();
  const queryClient = useQueryClient();
  const isShown = useIsShown();
  const { mutate, isPending, error } = useMutation({
    mutationKey,
    mutationFn: async ({ courier, tracking }: FileLabel) => {
      const path = `/api/couriers/${courier}/label?tracking=${encodeURIComponent(tracking)}`;
      const pdf = await requestPdf(path, { token, timeoutMs: TIMEOUT_MS });
      if (isShown.current) await sharePdf(`label-${tracking}`, pdf);
    },
  });

  // Asked of the client, as a second press can come before the button is switched off.
  const fetchLabel = (label: FileLabel) => {
    if (!queryClient.isMutating({ mutationKey })) mutate(label);
  };
  return { fetchLabel, isPending, error };
}
