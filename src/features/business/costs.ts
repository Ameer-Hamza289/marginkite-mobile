import { z } from 'zod';

import { percent } from '@/shared/format';

/** How well the server knows what the sold products cost the store. */
export const costFigures = {
  /** What it takes for a product without a cost of its own, in percent of the price. */
  cogsPct: z.number().nullish(),
  /** The share of delivered items with a cost of their own. Null when nothing was delivered. */
  cogsCoverage: z.number().nullish(),
};

type CostFigures = { cogsPct?: number | null; cogsCoverage?: number | null };

/** Said beside a profit that is too high, as products without a cost are counted as if they were free. */
export function costsWarning({ cogsPct, cogsCoverage }: CostFigures): string | undefined {
  if (cogsPct || cogsCoverage == null || cogsCoverage >= 1) return undefined;
  const missing =
    cogsCoverage === 0
      ? 'Your products have no cost saved'
      : `${percent(1 - cogsCoverage)} of what was delivered has no product cost saved`;
  return `${missing}, so profits look higher here than they are. Enter product costs on the web dashboard.`;
}
