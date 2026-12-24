import { ApiError } from '@/shared/api';
import { Button, ErrorText } from '@/shared/ui';

import { openLink } from '../contact';
import type { OrderDetail } from '../schemas';
import { labelOf } from './label';
import { useFileLabel } from './useFileLabel';

function messageOf(error: Error | null) {
  if (!error) return undefined;
  return error instanceof ApiError ? error.message : 'This phone could not open the label.';
}

/** Prints or shares the label of a booked parcel, with what the phone has for that. */
export function LabelButton({ order }: { order: OrderDetail }) {
  const { fetchLabel, isPending, error } = useFileLabel();
  const label = labelOf(order);
  if (!label) return null;

  return (
    <>
      <Button
        label="Print or share label"
        icon="print-outline"
        variant="secondary"
        loading={isPending}
        onPress={() => ('url' in label ? openLink(label.url) : fetchLabel(label))}
      />
      <ErrorText message={messageOf(error)} />
    </>
  );
}
