import { momentIn } from '@/shared/format';

import { stages } from '../rules';
import type { OrderDetail } from './schemas';
import { Line, Section } from './Section';

const stageName = (stage: string) => stages.find(({ id }) => id === stage)?.label ?? 'Open';

/** Which order this is and where it stands. */
export function HeaderSection({ order, timezone }: { order: OrderDetail; timezone: string }) {
  const { name, createdAt, cancelled } = order.order;
  const stage = cancelled ? 'Cancelled' : stageName(order.stage);
  const placed = momentIn(timezone, new Date(createdAt), new Date());

  return (
    <Section title="Order">
      <Line>{name}</Line>
      <Line tone={cancelled ? 'warning' : 'muted'}>{`${stage} · placed ${placed}`}</Line>
    </Section>
  );
}
