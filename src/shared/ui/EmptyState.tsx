import { Button } from './Button';
import type { IconName } from './Icon';
import { Message } from './Message';

type Props = {
  title: string;
  message: string;
  /** What the screen would hold, so that it reads at a glance. */
  icon?: IconName;
  action?: { label: string; onPress: () => void };
};

export function EmptyState({ title, message, icon = 'storefront-outline', action }: Props) {
  return (
    <Message icon={icon} title={title} message={message}>
      {action ? <Button label={action.label} variant="secondary" onPress={action.onPress} /> : null}
    </Message>
  );
}
