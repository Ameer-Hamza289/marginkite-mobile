import { Share } from 'react-native';

import { useOneAtATime } from '@/shared/api';
import { money } from '@/shared/format';
import { Button, Card, DetailRow, ErrorText, FigureRow, ShortList } from '@/shared/ui';

import type { CourierMoney } from './api';
import { aboutProblem, counted, listForCourier } from './words';

const SHOWN_AT_FIRST = 10;

type Props = { data: CourierMoney; currency: string };

/** Parcels whose money is late or short, to raise with the courier. */
export function Problems({ data, currency }: Props) {
  const { problems, totals, lateDays } = data;
  const share = useOneAtATime(() => Share.share({ message: listForCourier(problems, currency) }));

  if (!problems.length) {
    return (
      <Card tone="success" title="Nothing late or short">
        <FigureRow label={`Late after ${counted(lateDays, 'day')}`} value="None" />
      </Card>
    );
  }
  return (
    <Card tone="danger" title="Raise with the courier">
      {totals.late ? (
        <FigureRow
          label={`Late, over ${counted(lateDays, 'day')}`}
          value={money(totals.lateAmt, currency)}
        />
      ) : null}
      {totals.short ? (
        <FigureRow label="Paid short" value={money(totals.shortAmt, currency)} />
      ) : null}
      <ShortList items={problems} first={SHOWN_AT_FIRST}>
        {(problem) => {
          const { title, details, kind } = aboutProblem(problem, currency);
          return (
            <DetailRow
              key={`${problem.name} ${problem.tracking}`}
              title={title}
              details={details}
              value={money(problem.missing, currency)}
              note={kind}
              tone="danger"
            />
          );
        }}
      </ShortList>
      <ErrorText message={share.error ? 'Could not open the share menu.' : undefined} />
      <Button
        label="Share list"
        icon="share-outline"
        variant="secondary"
        loading={share.isPending}
        onPress={() => share.run(undefined)}
      />
    </Card>
  );
}
