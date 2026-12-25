import { createContext, type ReactNode, useContext, useLayoutEffect, useState } from 'react';

type Place = (footer: ReactNode) => void;

const Slot = createContext<Place | null>(null);

/**
 * Leaves room below a page for the `Footer` of a form deep inside it, so that the form's next step can
 * stay under the thumb while the page scrolls. One footer at a time.
 */
export function WithFooter({ children }: { children: ReactNode }) {
  const [footer, setFooter] = useState<ReactNode>(null);
  return (
    <Slot value={setFooter}>
      {children}
      {footer}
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
