import { useState } from 'react';

import { StorePage } from '@/features/business';
import { amountIn } from '@/shared/format';
import { Card, ChoiceList } from '@/shared/ui';

import { type Costing, readCosting } from './api';
import { AmountField } from './CostFields';
import { CostSum } from './CostSum';
import { extrasOf } from './price';

function Calculator({ costing: { rules }, currency }: { costing: Costing; currency: string }) {
  const [typed, setTyped] = useState('');
  const [prefix, setPrefix] = useState(rules.categories[0]?.prefix);
  const kind = rules.categories.find((one) => one.prefix === prefix);
  const costs = {
    purchase: amountIn(typed) ?? 0,
    packaging: kind?.packaging ?? 0,
    shipping: kind?.shipping ?? 0,
    extras: extrasOf(kind ?? {}, rules),
    markup: null,
  };
  const isWrong = typed.trim() !== '' && amountIn(typed) === undefined;
  return (
    <>
      <CostSum costs={costs} rules={rules} currency={currency} />
      <Card>
        <AmountField
          name="purchase"
          label="You pay for one"
          value={typed}
          error={isWrong ? 'Enter an amount, such as 850' : undefined}
          onType={setTyped}
        />
      </Card>
      <Card title="Kind of product" icon="pricetag-outline">
        <ChoiceList
          choices={rules.categories.map(({ prefix: id, label }) => ({ id, name: label }))}
          chosen={prefix}
          onChoose={setPrefix}
        />
      </Card>
    </>
  );
}

/** What to sell something for, before buying it. Nothing is saved. */
export function CalculatorScreen() {
  return (
    <StorePage title="Try a price" parent="/costing" read={readCosting}>
      {({ data, store }) => <Calculator costing={data} currency={store.currency} />}
    </StorePage>
  );
}
