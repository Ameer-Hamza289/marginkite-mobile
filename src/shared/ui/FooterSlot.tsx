import { createContext, type ReactNode, useContext, useLayoutEffect, useState } from 'react';

import { useKeyboardShown } from './useKeyboardShown';

type Place = (footer: ReactNode) => void;

const Slot = createContext<Place | null>(null);

type Props = {
  children: ReactNode;
  /**
   * Takes the footer away while the keyboard is up, for a long form whose next step comes after the
   * typing: the room goes to the field being typed in. Leave it off where the step must stay in reach.
   */
  hideWhileTyping?: boolean;
};

/**
 * Leaves room below a page for the `Footer` of a form deep inside it, so that the form's next step can
 * stay under the thumb while the page scrolls. One footer at a time.
 */
export function WithFooter({ children, hideWhileTyping = false }: Props) {
  const [footer, setFooter] = useState<ReactNode>(null);
  const typing = useKeyboardShown();
  return (
    <Slot value={setFooter}>
      {children}
      {hideWhileTyping && typing ? null : footer}
    </Slot>
  );
}

/** Shows its children in the room the nearest `WithFooter` leaves, or in place without one. */
export function Footer({ children }: { children: ReactNode }) {
  const place = useContext(Slot);
  useLayoutEffect(() => {
    place?.(children);
  }, [place, children]);
  useLayoutEffect(() => () => place?.(null), [place]);
  return place ? null : children;
}
