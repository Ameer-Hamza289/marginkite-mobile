import { ChoiceList, useAnnounce } from '@/shared/ui';

import { Line, Section } from '../../Section';
import type { Price, Prices } from './api';
import { costOf, serviceOf } from './buyLabel';

function inWords(price: Price): string {
  const { days } = price;
  const takes = days ? `, ${days} ${days === 1 ? 'day' : 'days'}` : '';
  return `${serviceOf(price)}, ${costOf(price)}${takes}`;
}

type Props = { prices: Prices; chosen: Price; onChoose: (key: string) => void };

/** What each carrier asks. The one the store's own rule would take is chosen at first. */
export function PriceList({ prices, chosen, onChoose }: Props) {
  const choices = prices.rates.map((price) => ({ id: price.key, name: inWords(price) }));
  useAnnounce(`${choices.length} prices. Chosen: ${inWords(chosen)}`);
  return (
    <Section title="Carrier and price" icon="pricetag-outline">
      <Line tone="muted">{`Your store picks the ${prices.rule} one. You can pick another.`}</Line>
      <ChoiceList choices={choices} chosen={chosen.key} onChoose={onChoose} />
    </Section>
  );
}
