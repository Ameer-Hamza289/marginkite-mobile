import { useRouter } from 'expo-router';

import { mayOpen } from '@/features/auth';
import { StoreScroll, useStoreChange } from '@/features/business';
import { exactMoney, quantity, whenText } from '@/shared/format';
import {
  BottomBar,
  Button,
  Card,
  DetailRow,
  ErrorText,
  FigureRow,
  questions,
  ShortList,
  Stat,
  Text,
} from '@/shared/ui';

import { aboutSupply, type Move, removeSupply, type Supply } from './api';
import { SupplyPage } from './SupplyPage';
import { aboutMove, isRunningOut, lastsFor, useOf } from './words';

const MOVES_SHOWN = 8;

function InStock({ supply, currency }: { supply: Supply; currency: string }) {
  const { name, onHand, lowAt, unitCost, used30, backOnReturn } = supply;
  return (
    <Card tone="ink" title={name}>
      <Stat label="In stock" value={quantity(onHand)} large />
      <Text color="textMuted">
        {isRunningOut(supply) && onHand > 0 ? 'Running low. ' : ''}
        {`${lastsFor(supply)}.`}
      </Text>
      <FigureRow label="Used in the last 30 days" value={quantity(used30)} />
      {unitCost ? <FigureRow label="Each costs" value={exactMoney(unitCost, currency)} /> : null}
      {lowAt ? <FigureRow label="Runs low at" value={quantity(lowAt)} /> : null}
      <Text size="label" color="textMuted">
        {`Uses ${useOf(supply)}.${backOnReturn ? ' Comes back when a parcel is returned.' : ''}`}
      </Text>
    </Card>
  );
}

function History({ moves, currency, timezone }: HistoryProps) {
  if (!moves.length) return null;
  const numbered = moves.map((move, index) => ({ move, index }));
  return (
    <Card title="History" icon="time-outline">
      <ShortList items={numbered} first={MOVES_SHOWN}>
        {({ move, index }) => {
          const { title, details, change, left } = aboutMove(move, currency);
          const when = whenText(timezone, move.at, new Date());
          return (
            <DetailRow
              // Two changes can be alike, and new ones come first.
              key={moves.length - index}
              title={title}
              details={[when, details].filter(Boolean).join(' · ')}
              value={change}
              note={left}
            />
          );
        }}
      </ShortList>
    </Card>
  );
}
type HistoryProps = { moves: Move[]; currency: string; timezone: string };

function Actions({ supply, storeId, isOutdated }: ActionsProps) {
  const { id, name } = supply;
  const router = useRouter();
  const removal = useStoreChange({
    storeId,
    change: (token) => removeSupply(token, id),
    // Only the list: this page would say that the supply is gone just before it closes.
    stale: aboutSupply(),
    next: '/supplies',
    ifUnclear: 'Go back to the list to see whether it is still there.',
  });
  const remove = async () => {
    const isSure = await questions.ask({
      title: `Remove ${name}?`,
      text: 'It stops counting parcels and leaves the list. This cannot be undone here.',
      yes: 'Remove',
      destructive: true,
    });
    if (isSure) removal.run(undefined);
  };
  const open = (form: 'count' | 'edit') =>
    router.push({ pathname: `/supplies/[id]/${form}`, params: { id } });
  return (
    <>
      <Button label="Correct the count" variant="secondary" onPress={() => open('count')} />
      <Button label="Edit" variant="secondary" onPress={() => open('edit')} />
      <ErrorText message={removal.problem} />
      <Button
        label="Remove"
        variant="quiet"
        loading={removal.isPending}
        disabled={isOutdated}
        onPress={() => void remove()}
      />
    </>
  );
}
type ActionsProps = { supply: Supply; storeId: string; isOutdated: boolean };

/** What is done most with a supply, kept under the thumb below its history. */
function AddStock({ id }: { id: string }) {
  const router = useRouter();
  return (
    <BottomBar>
      <Button
        label="Add stock"
        onPress={() => router.push({ pathname: '/supplies/[id]/restock', params: { id } })}
      />
    </BottomBar>
  );
}

/** One supply: how many are left, what can be done, and what happened to the count. */
export function SupplyScreen() {
  return (
    <SupplyPage title="Supply">
      {(supply, page) => {
        const { data, store, isOutdated } = page;
        const mayChange = mayOpen(store.role, 'stockChanges');
        return (
          <StoreScroll page={page} bar={mayChange ? <AddStock id={supply.id} /> : undefined}>
            <InStock supply={supply} currency={store.currency} />
            {mayChange ? (
              <Actions supply={supply} storeId={store.id} isOutdated={isOutdated} />
            ) : null}
            <History moves={data.moves} currency={store.currency} timezone={store.timezone} />
          </StoreScroll>
        );
      }}
    </SupplyPage>
  );
}
