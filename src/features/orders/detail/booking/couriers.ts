import type { OrderDetail } from '../schemas';
import type { Courier } from './schemas';

/** EasyPost sells its labels: a booking costs money at once, which the phone does not show yet. */
export const sellsLabels = (courier: string) => courier === 'easypost';

/** The connected couriers an order can be booked with from the phone. */
export const bookableCouriers = ({ couriers }: OrderDetail): Courier[] =>
  (couriers ?? []).filter(({ id }) => !sellsLabels(id));
