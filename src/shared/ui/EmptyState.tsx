import { Button } from './Button';
import { Message } from './Message';

type Props = {
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
};

export function EmptyState({ title, message, action }: Props) {
  return (
    <Message icon="storefront-outline" title={title} message={message}>
      {action ? <Button label={action.label} variant="secondary" onPress={action.onPress} /> : null}
    </Message>
  );
}
