import { usePreventRemove } from 'expo-router';
import { useRef, useState } from 'react';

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
  text: 'It goes on without this page. The Orders page then has the order, or says why it has not.',
  yes: 'Leave',
  no: 'Stay',
};

type Form = { filledIn: boolean; busy: boolean; isBusy: () => boolean };

/** Asks before a filled-in form is lost. Returns a way to leave without the question. */
export function useLeaveGuard({ filledIn, busy, isBusy }: Form) {
  const [leaving, setLeaving] = useState(false);
  const hasLeft = useRef(false);

  const allow = usePreventRemove(!leaving && (filledIn || busy), async ({ repeat }) => {
    if (!(await questions.ask(busy ? leaveIt : discard))) return;
    // The order can be finished while the question is open. The answer was not about what is here now.
    if (hasLeft.current || (busy && !isBusy())) return;
    setLeaving(true);
    repeat();
  });

  return (leave: () => void) => {
    hasLeft.current = true;
    setLeaving(true);
    allow();
    leave();
  };
}
