/** How many there are of something that can also be used in parts. */
export const quantity = (count: number): string =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(count);
