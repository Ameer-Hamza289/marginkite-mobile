import { usePreventRemove } from 'expo-router';
import { useRef, useState } from 'react';

import { type Question, questions } from './questions';

type Words = {
  /** Asked when something typed would be lost. */
  discard: Question;
  /** Asked while it is being saved. */
  leaveIt: Question;
};
type Form = { filledIn: boolean; busy: boolean; isBusy: () => boolean };

/** Asks before a filled-in form is lost. Returns a way to leave without the question. */
export function useLeaveGuard({ filledIn, busy, isBusy }: Form, { discard, leaveIt }: Words) {
  const [leaving, setLeaving] = useState(false);
  const hasLeft = useRef(false);

  const allow = usePreventRemove(!leaving && (filledIn || busy), async ({ repeat }) => {
    if (!(await questions.ask(busy ? leaveIt : discard))) return;
    // It can be finished while the question is open. The answer was not about what is here now.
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
