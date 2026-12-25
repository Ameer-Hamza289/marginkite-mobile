import { Button } from './Button';
import { Message } from './Message';

type Props = {
  /** What could not be done, such as "Could not load your orders". */
  title?: string;
  message: string;
  onRetry: () => void;
};

export function ErrorState({ title = 'Something went wrong', message, onRetry }: Props) {
  return (
    <Message icon="alert-circle-outline" title={title} message={message} announce>
      <Button label="Try again" onPress={onRetry} />
    </Message>
  );
}
