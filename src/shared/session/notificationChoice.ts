import { z } from 'zod';

import { inOrder, secureItem } from './secureItem';

const item = secureItem('marginkite.notifications');

const choice = z.object({
  /** Whoever logs in next on this phone chooses for themselves. */
  userId: z.string(),
  kinds: z.array(z.string()),
  /** Where notifications for this phone are sent. */
  address: z.string(),
});

export type NotificationChoice = z.infer<typeof choice>;

/** What someone wants to be told about on this phone. */
export const notificationChoice = {
  /** Null when nothing was chosen, or the phone cannot read it. */
  read: async (userId: string): Promise<NotificationChoice | null> => {
    try {
      const saved = choice.parse(JSON.parse((await item.read()) || 'null'));
      return saved.userId === userId ? saved : null;
    } catch {
      return null;
    }
  },
  save: (chosen: NotificationChoice) => inOrder(() => item.save(JSON.stringify(chosen))),
};
