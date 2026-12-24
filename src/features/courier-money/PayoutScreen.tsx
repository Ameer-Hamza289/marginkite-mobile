import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useState } from 'react';

import { useToken } from '@/features/auth';
import { type Page, StorePage } from '@/features/business';
import { useOneAtATime } from '@/shared/api';
import { amountIn, money, shortDay } from '@/shared/format';
import { Button, Card, EmptyState, ErrorText, FigureRow, Text, TextField } from '@/shared/ui';

import { type CourierMoney, type Payout, readMoney, saveReceived } from './api';
import { comparison, counted, percent } from './words';

/** How the expected amount is made up. */
function Expected({ payout, page }: { payout: Payout; page: Page<CourierMoney> }) {
  const { currency } = page.store;
  const minus = (amount: number) => `−${money(amount, currency)}`;
  const returned = payout.returns ? `, ${payout.returns} returned` : '';
  const { text } = comparison(payout, currency);
  return (
    <Card title={`${payout.name}, ${shortDay(payout.date)}`} icon="wallet-outline">
      <FigureRow
        label={`${counted(payout.parcels, 'parcel')}${returned}`}
        value={money(payout.cod, currency)}
      />
      <FigureRow label="Courier fees" value={minus(payout.fees)} />
      {payout.tax ? (
        <FigureRow label={`Income tax, ${percent(page.data.tax.rate)}`} value={minus(payout.tax)} />
      ) : null}
      <FigureRow label="Expected" value={money(payout.expected, currency)} large />
      {payout.received === null ? null : (
        <FigureRow label={`Reached your bank: ${money(payout.received, currency)}`} value={text} />
      )}
    </Card>
  );
}

/** Saves what reached the bank, then returns to the list, which says whether it matches. */
function useSave(payout: Payout, reload: () => Promise<unknown>) {
  const token = useToken();
  const router = useRouter();
  const navigation = useNavigation();

  return useOneAtATime(async (amount: number | null) => {
    await saveReceived(token, payout, amount);
    await reload();
    // The person may have gone elsewhere meanwhile.
    if (navigation.isFocused()) router.dismissTo('/courier-money');
  });
}

function Received({ payout, page }: { payout: Payout; page: Page<CourierMoney> }) {
  const [typed, setTyped] = useState(() => String(payout.received ?? ''));
  const [problem, setProblem] = useState<string>();
  const save = useSave(payout, page.reload);

  const check = () => {
    const amount = amountIn(typed);
    // Emptied on purpose, to forget what was entered before.
    const isCleared = !typed.trim() && payout.received !== null;
    const isRight = amount !== undefined || isCleared;
    setProblem(isRight ? undefined : 'Enter the amount, such as 12500');
    if (isRight) save.run(amount ?? null);
  };
  return (
    <Card title="In your bank" icon="business-outline">
      <TextField
        testID="payout-received"
        label="What reached your bank"
        keyboardType="decimal-pad"
        value={typed}
        onChangeText={setTyped}
        error={problem}
      />
      <ErrorText message={save.error?.message} />
      <Button label="Save" loading={save.isPending} onPress={check} />
    </Card>
  );
}

function OnePayout({ page }: { page: Page<CourierMoney> }) {
  const { courier, date } = useLocalSearchParams<{ courier: string; date: string }>();
  const payout = page.data.payouts.find((one) => one.courier === courier && one.date === date);

  if (!payout) {
    return <EmptyState title="Payout not found" message="Open it from the list of payouts." />;
  }
  return (
    <>
      <Expected payout={payout} page={page} />
      {page.canChange ? (
        <Received payout={payout} page={page} />
      ) : (
        <Text size="label" color="textMuted">
          Only an owner or admin can enter what reached the bank.
        </Text>
      )}
    </>
  );
}

/** One payout of a courier, next to what really arrived. */
export function PayoutScreen() {
  return (
    <StorePage title="Payout" parent="/courier-money" read={readMoney}>
      {(page) => <OnePayout page={page} />}
    </StorePage>
  );
}
