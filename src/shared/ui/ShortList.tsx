import { type ReactNode, useState } from 'react';

import { Button } from './Button';

type Props<T> = {
  items: T[];
  /** How many show at first. */
  first: number;
  children: (item: T) => ReactNode;
};

/** The start of a list that can be long, with a way to see all of it. */
export function ShortList<T>({ items, first, children }: Props<T>) {
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? items : items.slice(0, first);
  return (
    <>
      {shown.map(children)}
      {items.length > first ? (
        <Button
          label={showsAll ? 'Show fewer' : `Show all ${items.length}`}
          variant="quiet"
          onPress={() => setShowsAll(!showsAll)}
        />
      ) : null}
    </>
  );
}
