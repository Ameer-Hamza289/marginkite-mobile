import type { StuckParcel } from '../detail/followup/message';
import type { MarkFollowedUp } from '../detail/followup/useMarkFollowedUp';
import type { OrderRow } from '../schemas';
import { areAllAsked, parcelsInWords } from './stuck';

/** `done` is good news; `changed` means the message is no longer right for some of its parcels. */
export type News = { kind: 'done' | 'changed'; title: string; text: string; button: string };

const ordersOf = (parcels: StuckParcel[]) => parcels.map(({ order }) => order).join(', ');

/** What the latest orders say about the parcels of the message, if that matters to the person. */
export function newsFor(
  changed: StuckParcel[],
  rows: OrderRow[],
  mark: MarkFollowedUp,
): News | null {
  // While they are being marked, the difference is the mark itself.
  if (mark.isPending) return null;
  // The answer got lost, but the server did remember it.
  if (mark.error && mark.marked.length && areAllAsked(mark.marked, rows)) {
    const what = parcelsInWords(mark.marked.length);
    return {
      kind: 'done',
      title: 'All done',
      text: `Marked ${what} as followed up.`,
      button: 'Done',
    };
  }
  if (!changed.length) return null;
  return {
    kind: 'changed',
    title: 'There is other news now',
    text: `About ${ordersOf(changed)}.`,
    button: 'Start again with the latest',
  };
}

/** Once the message went out, news about some parcels only takes those out of the mark. */
export function leftOutOfMark(changed: StuckParcel[]): string {
  const them = changed.length === 1 ? 'it is' : 'they are';
  return `There is other news about ${ordersOf(changed)}, so ${them} left out.`;
}
