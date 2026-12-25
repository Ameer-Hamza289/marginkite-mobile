import { useQueryClient } from '@tanstack/react-query';
import { useNavigation } from 'expo-router';
import { useState } from 'react';
import { z } from 'zod';

import { useToken } from '@/features/auth';
import { request, useOneAtATime } from '@/shared/api';

import type { StuckParcel } from './message';
import type { Channel } from './ways';

export const followUpReply = z.object({ ok: z.literal(true) });

/**
 * Has MarginKite remember that the courier was asked about the parcels. That note changes nothing about
 * their orders, so this does not go the way of the changes that do, and repeating it only adds another note.
 * Without `onMarked`, what follows is for `run` to say.
 */
export function useMarkFollowedUp(storeId: string, parcels: StuckParcel[], onMarked?: () => void) {
  const token = useToken();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  // The parcels may change after a press; what the server was told is what an unclear answer is about.
  const [marked, setMarked] = useState<StuckParcel[]>([]);

  const oneAtATime = useOneAtATime(async (channel: Channel) => {
    setMarked(parcels);
    const items = parcels.map(({ tracking, order, followUp: { kind, title } }) => ({
      tracking,
      kind,
      title,
      order,
    }));
    try {
      const body = { channel, items };
      await request('/api/ops/followups', { schema: followUpReply, token, body });
    } finally {
      // Also after a failure, as it may have been remembered all the same.
      void queryClient.invalidateQueries({ queryKey: ['orders', storeId] });
      void queryClient.invalidateQueries({ queryKey: ['order', storeId] });
    }
    // The person may have gone elsewhere meanwhile.
    if (onMarked && navigation.isFocused()) onMarked();
  });
  return { ...oneAtATime, marked };
}

export type MarkFollowedUp = ReturnType<typeof useMarkFollowedUp>;
