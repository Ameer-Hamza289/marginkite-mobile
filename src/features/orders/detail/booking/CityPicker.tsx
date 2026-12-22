import { useState } from 'react';

import { Button, ErrorText, FigureRow, TextField } from '@/shared/ui';

import { Line, Section } from '../Section';
import type { Courier } from './schemas';
import { useCitySearch } from './useCitySearch';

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
  const { cities, error } = useCitySearch(courier.id, typed);
  const offered = (cities ?? suggested).filter((city) => city !== chosen);

  const choose = (city: string) => {
    onChoose(city);
    setTyped('');
  };

  return (
    <Section title={`${courier.name} city`}>
      <FigureRow label="City" value={chosen || 'Not picked'} />
      <ErrorText message={problem} />
      {offered.map((city) => (
        <Button key={city} label={city} variant="secondary" onPress={() => choose(city)} />
      ))}
      {cities?.length === 0 ? <Line tone="muted">{`No ${courier.name} city matches`}</Line> : null}
      <ErrorText message={error?.message} />
      <TextField label={`Search ${courier.name} cities`} value={typed} onChangeText={setTyped} />
    </Section>
  );
}
