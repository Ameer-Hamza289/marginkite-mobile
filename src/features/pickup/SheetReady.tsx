import { useEffect, useRef } from 'react';

import { useOneAtATime } from '@/shared/api';
import { Button, Card, ErrorText, useAnnounce } from '@/shared/ui';

import { countOf } from './countOf';
import type { Sheet } from './useLoadSheet';

/** Says that the load sheet was made, and opens it. */
export function SheetReady({ sheet, courier }: { sheet: Sheet; courier: string }) {
  const { run, isPending, error } = useOneAtATime((made: Sheet) => made.share());
  const title = `${courier} load sheet ready for ${countOf(sheet.count)}`;
  useAnnounce(title);

  const opened = useRef<Sheet>(undefined);
  useEffect(() => {
    if (opened.current === sheet) return;
    opened.current = sheet;
    run(sheet);
  });

  return (
    <Card title={title} tone="success">
      <Button
        label="Print or share load sheet"
        icon="print-outline"
        variant="secondary"
        loading={isPending}
        onPress={() => run(sheet)}
      />
      <ErrorText message={error ? 'This phone could not open the load sheet.' : undefined} />
    </Card>
  );
}
