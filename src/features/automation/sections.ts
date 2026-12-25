import type { IconName } from '@/shared/ui';

import type { Settings } from './api';

/** The groups of settings, each with a page of its own. */
export const sections = [
  { id: 'booking', title: 'Automatic booking', icon: 'flash-outline' },
  { id: 'couriers', title: 'Which courier', icon: 'car-outline' },
  { id: 'parcels', title: 'Parcels and tracking', icon: 'cube-outline' },
  { id: 'contacts', title: 'Courier follow-ups', icon: 'chatbubble-outline' },
  { id: 'money', title: 'Courier money', icon: 'cash-outline' },
] as const satisfies { id: string; title: string; icon: IconName }[];

export type SectionId = (typeof sections)[number]['id'];

const choiceText = {
  off: 'You choose',
  suggest: 'Suggested',
  auto: 'Chosen automatically',
} as const;

/** How a group stands, below its name. */
export const summaryOf: Record<SectionId, (settings: Settings) => string> = {
  booking: ({ autoBook, autoFulfillExternal }) =>
    `Booking ${autoBook ? 'on' : 'off'}, fulfilling courier bookings ${autoFulfillExternal ? 'on' : 'off'}`,
  couriers: ({ courierChoice, courierRules: { length } }) =>
    `${choiceText[courierChoice]}, ${length} ${length === 1 ? 'rule' : 'rules'}`,
  parcels: ({ defaultWeightKg, orderType }) => `${defaultWeightKg} kg, ${orderType}`,
  contacts: ({ postexWhatsapp, postexEmail }) =>
    postexWhatsapp || postexEmail || 'No number or email yet',
  money: ({ codLateDays }) => `Late after ${codLateDays} ${codLateDays === 1 ? 'day' : 'days'}`,
};
