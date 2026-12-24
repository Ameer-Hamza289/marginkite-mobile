import { useState } from 'react';

import { Button, ErrorText, FigureRow, TextField, useAnnounce } from '@/shared/ui';

import { Line, Section } from '../Section';
import type { Courier } from './schemas';
import { SHOWN_CITIES, useCitySearch } from './useCitySearch';

type Props = {
  courier: Courier;
  chosen: string;
  suggested: string[];
  problem?: string;
  onChoose: (city: string) => void;
};

/** Couriers only take cities from their own list, so a city is picked and never typed. */
export function CityPicker({ courier, chosen, suggested, problem, onChoose }: Props) {
  const [typed, setTyped] = useState('');
  const { cities: found, error } = useCitySearch(courier.id, typed);
  const cities = found?.slice(0, SHOWN_CITIES);
  const offered = (cities ?? suggested).filter((city) => city !== chosen);

  const noMatch = `No ${courier.name} city matches`;
  useAnnounce(cities && (cities.length ? `Cities found: ${cities.join(', ')}` : noMatch));

  const choose = (city: string) => {
    onChoose(city);
    setTyped('');
  };

  return (
    <Section title={`${courier.name} city`} icon="location-outline">
      <FigureRow label="City" value={chosen || 'Not picked'} />
      <ErrorText message={problem} />
      <TextField
        icon="search"
        label={`Search ${courier.name} cities`}
        value={typed}
        onChangeText={setTyped}
      />
      {cities?.length === 0 ? <Line tone="muted">{noMatch}</Line> : null}
      <ErrorText message={error?.message} />
      {offered.map((city) => (
        <Button key={city} label={city} variant="secondary" onPress={() => choose(city)} />
      ))}
    </Section>
  );
}
