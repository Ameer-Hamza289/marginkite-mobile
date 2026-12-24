import type { Ready } from './question';
import type { Discount, Setup } from './schemas';
import { knownCode } from './fields';
import { type Line, productsOf } from './products';

function movedProduct({ product }: Line, setup: Setup, inWords: (amount: number) => string) {
  const now = productsOf(setup).find(({ variantId }) => variantId === product.variantId);
  if (!now) return `${product.title} is no longer for sale`;
  return now.price === product.price ? null : `${product.title} now costs ${inWords(now.price)}`;
}

function movedCode(discount: Discount | null, before: Setup, now: Setup) {
  const wasKnown = discount && knownCode(before.discounts.codes, discount.code);
  if (!wasKnown) return null;
  const known = knownCode(now.discounts.codes, discount.code);
  if (!known) return `the code ${discount.code} is no longer active`;
  const isSame = known.kind === discount.kind && known.value === discount.value;
  return isSame ? null : `the code ${discount.code} takes off something else`;
}

/** What changed in Shopify since the order was filled in, so that nobody agrees to an old price. */
export function whatMoved(
  { lines, order: { discount } }: Ready,
  before: Setup,
  now: Setup,
  inWords: (amount: number) => string,
): string[] {
  const moved = [
    ...lines.map((line) => movedProduct(line, now, inWords)),
    movedCode(discount, before, now),
  ];
  return moved.filter((one) => one !== null);
}

/** The lines at the prices of today, without what is no longer for sale. */
export function linesNow(lines: Line[], setup: Setup): Line[] {
  const products = productsOf(setup);
  return lines.flatMap(({ product, quantity }) => {
    const now = products.find(({ variantId }) => variantId === product.variantId);
    return now ? [{ product: now, quantity }] : [];
  });
}
