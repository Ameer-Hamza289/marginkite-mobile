import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useState } from 'react';

import { isManager, useToken } from '@/features/auth';
import { type Page, savingProblem, StorePage } from '@/features/business';
import { useOneAtATime } from '@/shared/api';
import { amountIn, money, shortDay } from '@/shared/format';
import {
  Button,
  Card,
  EmptyState,
  ErrorText,
  FigureRow,
  questions,
  Text,
  TextField,
  useLeaveGuard,
} from '@/shared/ui';

import { type CourierMoney, type Payout, readMoney, saveReceived } from './api';
import { comparison, counted, leaving, percent, withReceived } from './words';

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

type OwnPayout = { payout: Payout; page: Page<CourierMoney> };

/**
 * Saves what reached the bank, then returns to the list, which says whether it matches. Until then,
 * leaving asks first when something was typed, or while it is being saved.
 */
function useSave({ payout, page }: OwnPayout, isTyped: boolean) {
  const token = useToken();
  const router = useRouter();
  const navigation = useNavigation();

  const save = useOneAtATime(async (amount: number | null) => {
    try {
      await saveReceived(token, payout, amount);
      page.update((money) => withReceived(money, payout, amount));
    } finally {
      // Also after a failure: the amount may have been saved all the same.
      void page.readAgain();
    }
  });
  const leave = useLeaveGuard(
    { filledIn: isTyped, busy: save.isPending, isBusy: save.isBusy },
    leaving,
  );
  // The person may have gone elsewhere meanwhile.
  const backToList = () => {
    if (navigation.isFocused()) leave(() => router.dismissTo('/courier-money'));
  };
  /** For a save whose answer was lost, once reading again shows that it went through. */
  const savedAfterAll = () => {
    save.forgetError();
    backToList();
  };
  return { ...save, run: (amount: number | null) => save.run(amount, backToList), savedAfterAll };
}

/** The amount typed; null for an empty field, undefined when it is not an amount. */
const typedAmount = (text: string) => (text.trim() ? amountIn(text) : null);

const forget = {
  title: 'Forget what reached your bank for this payout?',
  text: 'The amount entered before is erased, and the payout shows as not checked.',
  yes: 'Forget it',
  destructive: true,
};

/** What is typed, and what was known when the typing started. Until then the field follows the server. */
type Typing = { text: string; known: number | null };

function useReceived({ payout, page }: OwnPayout) {
  const [typing, setTyping] = useState<Typing>();
  const [problem, setProblem] = useState<string>();
  const isTyped = typing !== undefined && typing.text !== String(typing.known ?? '');
  const save = useSave({ payout, page }, isTyped);
  const { text, known } = typing ?? {
    text: String(payout.received ?? ''),
    known: payout.received,
  };

  const type = (next: string) => {
    setTyping({ text: next, known });
    setProblem(undefined);
    save.forgetError();
  };
  const submit = async () => {
    const amount = typedAmount(text);
    if (known !== payout.received) {
      // What is typed is on record now: most likely this person's own save, whose answer was lost.
      if (amount === payout.received) return save.savedAfterAll();
      setTyping({ text, known: payout.received });
      return setProblem('Someone else changed this meanwhile. Save again to replace it.');
    }
    // Emptied on purpose, to forget what was entered before.
    const isCleared = amount === null && known !== null;
    if (amount === undefined || (amount === null && !isCleared)) {
      return setProblem('Enter the amount, such as 12500');
    }
    if (isCleared && !(await questions.ask(forget))) return;
    save.run(amount);
  };
  return { text, type, problem, submit: () => void submit(), save };
}

function Received({ payout, page }: OwnPayout) {
  const { text, type, problem, submit, save } = useReceived({ payout, page });
  return (
    <Card title="In your bank" icon="business-outline">
      <TextField
        testID="payout-received"
        label="What reached your bank"
        keyboardType="decimal-pad"
        value={text}
        onChangeText={type}
        error={problem}
      />
      <ErrorText message={savingProblem(save.error)} />
      <Button
        label="Save amount"
        loading={save.isPending}
        disabled={page.isOutdated}
        onPress={submit}
      />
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
      {isManager(page.store.role) ? (
        <Received payout={payout} page={page} />
      ) : (
        <Text size="label" color="textMuted">
          Only an owner, admin or store manager can enter what reached the bank.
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
