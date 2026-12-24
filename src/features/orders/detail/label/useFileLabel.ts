import { useMutation } from '@tanstack/react-query';
import { useNavigation } from 'expo-router';
import { useRef } from 'react';

import { useToken } from '@/features/auth';
import { requestPdf } from '@/shared/api';
import { sharePdf } from '@/shared/files';

import type { FileLabel } from './label';

// The server asks the courier for it, which can take a while.
const TIMEOUT_MS = 45_000;

/** Fetches the label of a parcel and hands it to the phone, one at a time. */
export function useFileLabel() {
  const token = useToken();
  const navigation = useNavigation();
  const isFetching = useRef(false);
  const { mutate, isPending, error } = useMutation({
    mutationFn: async ({ courier, tracking }: FileLabel) => {
      const path = `/api/couriers/${courier}/label?tracking=${encodeURIComponent(tracking)}`;
      const pdf = await requestPdf(path, { token, timeoutMs: TIMEOUT_MS });
      // It must not pop up over another screen, or after logging out.
      const isStillWanted = () => navigation.isFocused();
      if (isStillWanted()) await sharePdf(`label-${tracking}`, pdf, isStillWanted);
    },
    onSettled: () => {
      isFetching.current = false;
    },
  });

  const fetchLabel = (label: FileLabel) => {
    // A second press can come before the button is switched off.
    if (isFetching.current) return;
    isFetching.current = true;
    mutate(label);
  };
  return { fetchLabel, isPending, error };
}
