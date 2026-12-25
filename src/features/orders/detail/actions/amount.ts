import { amountIn } from '@/shared/format';

/** What the customer paid, or what is wrong with it. */
export function readAmount(
  typed: string,
  { max, inWords }: { max: number; inWords: string },
): { amount: number } | { problem: string } {
  const amount = amountIn(typed) ?? 0;
  if (!(amount > 0)) return { problem: 'Enter the amount the customer paid' };
  // The server allows the same half unit for rounding.
  if (amount > max + 0.5) return { problem: `Only ${inWords} is unpaid` };
  return { amount };
}
