import { whenText } from '@/shared/format';
import { Button, ErrorText } from '@/shared/ui';

import { openLink } from './contact';
import { OrderScroll } from './OrderScroll';
import { type OrderContext, OrderView } from './OrderView';
import type { OrderDetail } from './schemas';
import { Line, Section } from './Section';
import { TimelineEntry } from './TimelineEntry';

function ScanList({ info, timezone }: { info: OrderDetail['trackingInfo']; timezone: string }) {
  if (!info) {
    return <Line tone="muted">This courier is not connected, so its scans cannot be shown.</Line>;
  }
  const newestFirst = [...(info.history ?? [])].reverse();
  if (!newestFirst.length) return info.error ? null : <Line tone="muted">No scans yet</Line>;
  const now = new Date();

  return (
    <Section title="Scans">
      {newestFirst.map((scan, index) => (
        <TimelineEntry
          key={index}
          text={scan.message ?? ''}
          when={scan.at ? whenText(timezone, scan.at, now) : 'Time unknown'}
        />
      ))}
    </Section>
  );
}

function Scans(context: OrderContext) {
  const { order, timezone, onRefresh } = context;
  const { trackingInfo, trackUrl } = order;

  return (
    <OrderScroll context={context}>
      {trackingInfo?.error ? (
        <>
          <ErrorText message={`The courier did not answer: ${trackingInfo.error}`} />
          <Button label="Try again" variant="secondary" onPress={onRefresh} />
        </>
      ) : null}
      <ScanList info={trackingInfo} timezone={timezone} />
      {/* The link comes from the server; only a web page may be opened. */}
      {trackUrl?.startsWith('https://') ? (
        <Button label="Open courier page" onPress={() => openLink(trackUrl)} />
      ) : null}
    </OrderScroll>
  );
}

export function TrackingScreen() {
  return <OrderView title="Tracking">{(context) => <Scans {...context} />}</OrderView>;
}
