import { useMutation } from '@tanstack/react-query';

import { useToken } from '@/features/auth';

import { orderActionsApi } from '../../actions/api';
import type { PriceRequest, Prices } from './api';

/** The same service can be on offer twice, at two prices. The list starts with the cheapest. */
function withoutRepeats(prices: Prices): Prices {
  const isFirst = ({ key }: Prices['rates'][number], index: number) =>
    prices.rates.findIndex((other) => other.key === key) === index;
  return { ...prices, rates: prices.rates.filter(isFirst) };
}

/** Asks the carriers for their prices. They only hold for the very parcel they were asked for. */
export function usePrices(orderId: string, parcel: PriceRequest | null) {
  const token = useToken();
  const { mutate, reset, data, error, isPending, variables } = useMutation({
    mutationFn: async (request: PriceRequest) =>
      withoutRepeats(await orderActionsApi(token, orderId).prices(request)),
  });
  const isForThisParcel = JSON.stringify(variables) === JSON.stringify(parcel);

  return {
    ask: mutate,
    /** For when they turned out not to hold any more. */
    forget: reset,
    prices: isForThisParcel ? data : undefined,
    error: isForThisParcel ? error : null,
    asking: isPending,
  };
}
