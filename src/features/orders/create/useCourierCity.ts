import { useState } from 'react';

import type { Courier } from '../detail/booking/schemas';
import { SHOWN_CITIES, useCitySearch } from '../detail/booking/useCitySearch';

const goesThere = (courier?: Courier, city?: string) =>
  courier && city ? `${courier.name} delivers to ${city}` : undefined;

/** The typed city as the courier spells it, and the cities to pick from until there is one. */
export function useCourierCity(courier: Courier | undefined, typed: string) {
  const id = courier?.id ?? '';
  // Each courier has its own list, so what was picked for one says nothing about another.
  const [picked, setPicked] = useState({ id: '', city: '' });
  const { cities = [], error, searchAgain } = useCitySearch(id, typed);
  const text = typed.trim();

  const isPicked = id !== '' && picked.id === id && picked.city === text;
  const same = cities.find((city) => city.toLowerCase() === text.toLowerCase());
  const courierCity = isPicked ? picked.city : same;

  return {
    courierCity,
    /** Tells that the courier goes there, or why that is not known. */
    found: goesThere(courier, courierCity),
    error: error?.message,
    searchAgain,
    offered: courierCity || text.length < 2 ? [] : cities.slice(0, SHOWN_CITIES),
    pick: (city: string) => setPicked({ id, city }),
  };
}

export type CourierCity = ReturnType<typeof useCourierCity>;
