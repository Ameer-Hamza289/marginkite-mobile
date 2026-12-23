import type { ReactNode } from 'react';

import { whenText } from '@/shared/format';
import { Button, FigureRow } from '@/shared/ui';

import type { OrderDetail } from './schemas';
import { Line, Section } from './Section';
import { TimelineEntry } from './TimelineEntry';

const riskTitles: Record<string, string> = { high: 'High return risk', medium: 'Return risk' };

// Reasons with points below zero speak for the customer, not against them.
const adds = ({ points }: { points?: number | null }) => (points ?? 1) > 0;

export function RiskSection({ risk }: { risk: OrderDetail['risk'] }) {
  const title = risk && riskTitles[risk.level];
  if (!risk || !title) return null;
  return (
    <Section title={title}>
      {risk.reasons.filter(adds).map((reason) => (
        <Line key={reason.text} tone="muted">
          {reason.text}
        </Line>
      ))}
    </Section>
  );
}

export function WarningsSection({ flags }: { flags: OrderDetail['flags'] }) {
  if (!flags.length) return null;
  return (
    <Section title="Needs a look" tone="danger">
      {flags.map((flag) => (
        <Line key={flag.text}>{flag.text}</Line>
      ))}
    </Section>
  );
}

type ParcelProps = { order: OrderDetail; onScans: () => void; children?: ReactNode };

export function ParcelSection({ order, onScans, children }: ParcelProps) {
  if (!order.tracking) {
    return (
      <Section title="Parcel">
        <Line tone="muted">
          {order.booked ? 'Booked, no tracking number' : 'Not booked with a courier'}
        </Line>
        {children}
      </Section>
    );
  }
  return (
    <Section title="Parcel">
      <FigureRow
        label={order.courierName || 'Courier'}
        value={order.trackingInfo?.status || order.px?.status || 'No status yet'}
      />
      <Line tone="muted">{order.tracking}</Line>
      {children}
      <Button label="Courier scans" variant="quiet" onPress={onScans} />
    </Section>
  );
}

type ActivityProps = { activity: OrderDetail['activity']; timezone: string };

export function ActivitySection({ activity, timezone }: ActivityProps) {
  if (!activity.length) return null;
  const now = new Date();
  return (
    <Section title="Activity">
      {activity.map((entry) => (
        <TimelineEntry
          key={`${entry.at} ${entry.message}`}
          text={entry.message}
          when={whenText(timezone, entry.at, now)}
        />
      ))}
    </Section>
  );
}
