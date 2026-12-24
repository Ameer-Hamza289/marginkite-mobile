import { useMutation } from '@tanstack/react-query';
import { useRef } from 'react';

/** Runs a task when asked, ignoring further presses until it ends. */
export function useOneAtATime<Input, Result>(task: (input: Input) => Promise<Result>) {
  // Kept apart from `isPending`: a second press can come before the button is switched off.
  const isRunning = useRef(false);
  const { mutate, reset, isPending, error, data } = useMutation({
    mutationFn: task,
    onSettled: () => {
      isRunning.current = false;
    },
  });

  const run = (input: Input) => {
    if (isRunning.current) return;
    isRunning.current = true;
    mutate(input);
  };
  /** For when the person moves on to something the last error says nothing about. */
  const forgetError = () => {
    if (!isRunning.current) reset();
  };
  /** As it is right now, for code that waited since the last render. */
  const isBusy = () => isRunning.current;
  return { run, forgetError, isBusy, isPending, error, data };
}
