import { isBeforeTheDoor } from '../figures';
import type { OrderDetail } from '../schemas';

export type FileLabel = { courier: string; tracking: string };
type Label = { url: string } | FileLabel;

/** The couriers whose labels the server hands out as a file. */
const givesFile = new Set(['postex', 'tcs']);

/** Where the label of the order's parcel is, or null when there is none to print. */
export function labelOf({ stage, booked, courier, tracking, labelUrl }: OrderDetail): Label | null {
  if (!booked || !tracking || !courier || !isBeforeTheDoor(stage)) return null;
  if (givesFile.has(courier)) return { courier, tracking };
  return labelUrl?.startsWith('https://') ? { url: labelUrl } : null;
}
