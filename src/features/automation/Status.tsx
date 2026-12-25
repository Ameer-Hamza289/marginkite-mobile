import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { isManager } from '@/features/auth';
import { type Page } from '@/features/business';
import { momentIn } from '@/shared/format';
import { Card, ErrorText, FigureRow, Text } from '@/shared/ui';

import type { Automation } from './api';
import { CheckNow } from './CheckNow';
import { useCouriers } from './useCouriers';
import { isOn, nextCheckText, ONLY_MANAGERS, outcomeText } from './words';

const LOOK_AGAIN_MS = 5000;

/** Follows a check that is going on until it ends. */
function useFollow(running: boolean, { isReading, readAgain }: Page<Automation>) {
  // On a slow connection a read can take longer than the wait, and another one would cancel it.
  const isDue = running && !isReading;
  useFocusEffect(
    useCallback(() => {
      if (!isDue) return;
      const timer = setTimeout(() => void readAgain(), LOOK_AGAIN_MS);
      return () => clearTimeout(timer);
    }, [isDue, readAgain]),
  );
}

const NothingOn = ({ running }: { running: boolean }) => (
  <Card tone="ink" title="Nothing is switched on">
    <Text color="textMuted">
      {running
        ? 'A check that had already started is still finishing, and may book a few more orders.'
        : 'MarginKite can book confirmed orders and fulfil them for you. Switch it on below.'}
    </Text>
  </Card>
);

/** Whether the service is at work, and what it did last. */
export function Status(page: Page<Automation>) {
  const { settings, running, lastRun, lastSummary } = page.data;
  const hasCourier = useCouriers().length > 0;
  useFollow(running, page);
  if (!isOn(settings)) return <NothingOn running={running} />;
  if (!hasCourier) {
    return (
      <Card tone="ink" title="No courier is connected">
        <Text color="textMuted">
          It is switched on, but nothing is booked or fulfilled until you connect a courier on the
          MarginKite website.
        </Text>
      </Card>
    );
  }
  const { timezone } = page.store;
  const now = new Date();
  // While one is running, the result is still that of the check before it.
  const result = running ? null : lastSummary;
  return (
    <Card
      tone="ink"
      title={settings.autoBook ? 'Confirmed orders are booked' : 'Watching couriers'}
    >
      <FigureRow label="Next check" value={nextCheckText(page.data, timezone, now)} />
      <FigureRow
        label="Last check"
        value={lastRun ? momentIn(timezone, new Date(lastRun), now) : 'Not yet'}
      />
      {result ? <FigureRow label="Result" value={outcomeText(result)} /> : null}
      <ErrorText message={result?.error && `The last check stopped: ${result.error}`} />
      {/* A check books real parcels, which only those who run the store may have done. */}
      {isManager(page.store.role) ? (
        <CheckNow {...page} />
      ) : (
        <Text size="label" color="textMuted">
          {ONLY_MANAGERS}
        </Text>
      )}
    </Card>
  );
}
