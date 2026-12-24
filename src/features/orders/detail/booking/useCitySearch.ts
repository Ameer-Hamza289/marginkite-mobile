import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useToken } from '@/features/auth';
import { request } from '@/shared/api';

import { citiesReply } from './schemas';

const TYPING_PAUSE_MS = 300;
const SHOWN = 8;

/** The value once it has stopped changing, so a word typed is one search and not five. */
function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

/** The courier's cities that contain the text; nothing without a courier or until two letters are typed. */
export function useCitySearch(courier: string, typed: string) {
  const token = useToken();
  const text = useSettled(typed.trim());
  const { data, error } = useQuery({
    queryKey: ['courier-cities', courier, text],
    queryFn: () =>
      request(`/api/couriers/${courier}/cities?q=${encodeURIComponent(text)}`, {
        schema: citiesReply,
        token,
      }),
    enabled: courier !== '' && text.length >= 2,
  });

  return { cities: data?.slice(0, SHOWN), error };
}
