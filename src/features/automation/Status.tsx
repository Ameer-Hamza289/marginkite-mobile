import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { type Page } from '@/features/business';
import { momentIn } from '@/shared/format';
import { Card, ErrorText, FigureRow, Text } from '@/shared/ui';

import type { Automation } from './api';
import { CheckNow } from './CheckNow';
import { useCouriers } from './useCouriers';
import { isOn, nextCheckText, outcomeText } from './words';

const LOOK_AGAIN_MS = 5000;

/** Follows a check that is going on until it ends. */
function useFollow(running: boolean, readAgain: () => Promise<unknown>) {
  useFocusEffect(
    useCallback(() => {
      if (!running) return;
      const timer = setInterval(() => void readAgain(), LOOK_AGAIN_MS);
      return () => clearInterval(timer);
    }, [running, readAgain]),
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
  useFollow(running, page.readAgain);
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
      <CheckNow {...page} />
    </Card>
  );
}
