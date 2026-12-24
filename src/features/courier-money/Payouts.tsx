import { useRouter } from 'expo-router';

import { money, shortDay } from '@/shared/format';
import { Card, DetailRow, ShortList, Text } from '@/shared/ui';

import type { Payout } from './api';
import { comparison } from './words';

const SHOWN_AT_FIRST = 8;

/** What each payout should have brought to the bank, and whether it did. */
export function Payouts({ payouts, currency }: { payouts: Payout[]; currency: string }) {
  const router = useRouter();
  if (!payouts.length) return null;

  return (
    <Card title="Payouts" icon="wallet-outline">
      <Text size="label" color="textMuted">
        What should have reached your bank. Open one to compare it with what did.
      </Text>
      <ShortList items={payouts} first={SHOWN_AT_FIRST}>
        {(payout) => {
          const { courier, name, date, expected } = payout;
          const { text, tone } = comparison(payout, currency);
          return (
            <DetailRow
              key={`${courier} ${date}`}
              title={shortDay(date)}
              details={name}
              value={money(expected, currency)}
              note={text}
              tone={tone}
              onPress={() =>
                router.push({
                  pathname: '/courier-money/[courier]/[date]',
                  params: { courier, date },
                })
              }
            />
          );
        }}
      </ShortList>
    </Card>
  );
}
