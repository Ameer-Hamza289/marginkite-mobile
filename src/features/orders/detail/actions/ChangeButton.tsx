import { Button } from '@/shared/ui';

import type { OrderContext } from '../OrderView';
import type { Change } from './changes';
import { useOrderChange } from './useOrderChange';

type Props = {
  label: string;
  context: OrderContext;
  change: Change;
  variant?: 'primary' | 'secondary' | 'quiet';
  /** See Button. */
  felt?: boolean;
};

/** A button that makes one change to the order. */
export function ChangeButton({ label, context, change, variant = 'secondary', felt }: Props) {
  const { make, busy, disabled } = useOrderChange(context);

  return (
    <Button
      label={label}
      variant={variant}
      loading={busy}
      disabled={disabled}
      felt={felt}
      onPress={() => void make(change)}
    />
  );
}
