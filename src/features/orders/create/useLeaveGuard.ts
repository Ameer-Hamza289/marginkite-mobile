import { usePreventRemove } from 'expo-router';
import { useState } from 'react';

import { questions } from '@/shared/ui';

const discard = {
  title: 'Discard this order?',
  text: 'It has not been created yet.',
  yes: 'Discard',
  no: 'Keep it',
  destructive: true,
};
const leaveIt = {
  title: 'Leave while it is being created?',
  text: 'It goes on without this page. Look for the order under Orders afterwards.',
  yes: 'Leave',
  no: 'Stay',
};

/** Asks before a filled-in form is lost. Returns a way to leave without the question. */
export function useLeaveGuard({ filledIn, busy }: { filledIn: boolean; busy: boolean }) {
  const [leaving, setLeaving] = useState(false);

  const allow = usePreventRemove(!leaving && (filledIn || busy), async ({ repeat }) => {
    if (!(await questions.ask(busy ? leaveIt : discard))) return;
    setLeaving(true);
    repeat();
  });

  return (leave: () => void) => {
    setLeaving(true);
    allow();
    leave();
  };
}
