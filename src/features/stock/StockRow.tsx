import { quantity } from '@/shared/format';
import { Card, DetailRow } from '@/shared/ui';

import type { StockedProduct } from './api';
import { leftOf, lowVariants, needsRestock, restockNote } from './words';

const joined = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');

/** One product: how many are left, and how long that lasts. */
export function StockRow({ product, days }: { product: StockedProduct; days: number }) {
  return (
    <DetailRow
      title={product.title}
      details={joined(`${quantity(product.sold30)} sold in ${days} days`, ...lowVariants(product))}
      value={leftOf(product)}
      note={restockNote(product)}
      tone={needsRestock(product) ? 'danger' : undefined}
    />
  );
}

/** The same with every size and colour below it. */
export function StockCard({ product, days }: { product: StockedProduct; days: number }) {
  const { variants } = product;
  if (variants.length < 2) {
    return (
      <Card>
        <StockRow product={product} days={days} />
      </Card>
    );
  }
  return (
    <Card>
      <DetailRow
        title={product.title}
        details={`${quantity(product.sold30)} sold in ${days} days`}
        value={leftOf(product)}
        note={restockNote(product)}
        tone={needsRestock(product) ? 'danger' : undefined}
      />
      {variants.map(({ title, sku, qty, tracked, sold30, daysLeft }, index) => (
        <DetailRow
          key={`${sku}-${index}`}
          title={title}
          details={joined(sku, `${quantity(sold30)} sold`)}
          value={leftOf({ tracked, inStock: qty })}
          note={restockNote({ tracked, inStock: qty, daysLeft })}
          tone={needsRestock({ tracked, inStock: qty, daysLeft }) ? 'danger' : undefined}
        />
      ))}
    </Card>
  );
}
