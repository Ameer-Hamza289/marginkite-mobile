import type { Outcome } from '../detail/actions/outcome';
import { done, notDone } from '../detail/actions/outcome';
import type { OrderActionsApi } from '../detail/actions/api';
import { autoBookingWarning, fulfilmentWarning, type Warning } from '../detail/actions/warnings';
import { afterBooking } from '../detail/booking/changes';
import { sellsLabels } from '../detail/booking/couriers';
import type { OrderDetail } from '../detail/schemas';
import type { Stage } from '../rules';

/** Something that can be done to several orders, one after the other. */
export type Task = {
  id: string;
  /** On the button and in the question, such as "Confirm 3 orders". */
  verb: string;
  /** While it runs, such as "Confirming 1 of 3". */
  doing: string;
  /** How the orders it was done to are listed. */
  finished: string;
  about: string;
  warning: Warning;
  isBooking?: boolean;
  /** What to do about the one order whose answer was unclear. */
  ifUnclear: string;
  send: (api: OrderActionsApi, now: OrderDetail) => Promise<Outcome>;
};

const confirm: Task = {
  id: 'confirm',
  verb: 'Confirm',
  doing: 'Confirming',
  finished: 'Confirmed',
  about: 'Do this once the customers have said yes.',
  warning: autoBookingWarning,
  ifUnclear: 'It may be confirmed all the same.',
  send: async (api) => {
    await api.confirm(true);
    return done('Confirmed');
  },
};

const book: Task = {
  id: 'book',
  verb: 'Book',
  doing: 'Booking',
  finished: 'Booked',
  about:
    'This books real parcels, with the courier MarginKite picks for each. They go to the addresses in Shopify, and the rider collects what is still unpaid. An order with a problem, such as an unknown city or a label to pick a price for, is left alone and listed for you.',
  warning: fulfilmentWarning,
  isBooking: true,
  ifUnclear:
    'A parcel may still have been booked. Look in your courier account before you book it again.',
  send: async (api, now) => {
    if (now.draft?.rates || sellsLabels(now.draft?.courier ?? '')) {
      const seller = now.draft?.courierName || 'Its courier';
      return notDone(`Open it to pick a price: ${seller} sells labels.`);
    }
    const reply = await api.bookAsSaved();
    return afterBooking(now, reply, `Booked with ${reply.courierName}: ${reply.tracking}.`);
  },
};

const fulfil: Task = {
  id: 'fulfil',
  verb: 'Mark fulfilled',
  doing: 'Marking',
  finished: 'Marked fulfilled',
  about: 'Shopify gets the tracking number of each parcel.',
  warning: fulfilmentWarning,
  ifUnclear: 'It may be marked fulfilled all the same.',
  send: async (api) => {
    const { tracking } = await api.fulfill();
    return done(`Fulfilled with ${tracking}`);
  },
};

/** What the orders of a stage wait for, the usual next step first. */
const byStage: Partial<Record<Stage, Task[]>> = {
  to_confirm: [confirm, book],
  to_book: [book],
  to_fulfill: [fulfil],
};

export const tasksFor = (stage: Stage): Task[] => byStage[stage] ?? [];

export const countOf = (orders: number) => `${orders} ${orders === 1 ? 'order' : 'orders'}`;
