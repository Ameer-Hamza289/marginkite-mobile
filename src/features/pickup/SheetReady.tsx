import { Button, Card, ErrorText, useAnnounce } from '@/shared/ui';

import { countOf } from './countOf';
import type { Sheet } from './sheetNews';
import type { LoadSheets } from './useLoadSheet';

type Props = { sheet: Sheet; courier: string; share: LoadSheets['share'] };

/** Says that the load sheet was made, and opens it again when asked. */
export function SheetReady({ sheet, courier, share }: Props) {
  const title = `${courier} load sheet ready for ${countOf(sheet.count)}`;
  useAnnounce(title);

  return (
    <Card title={title} tone="success">
      <Button
        label="Print or share load sheet"
        icon="print-outline"
        variant="secondary"
        loading={share.isPending}
        onPress={() => share.run(sheet)}
      />
      <ErrorText message={share.error ? 'This phone could not open the load sheet.' : undefined} />
    </Card>
  );
}
