import { Button } from './Button';
import { Message } from './Message';

type Props = {
  message: string;
  onRetry: () => void;
};

export function ErrorState({ message, onRetry }: Props) {
  return (
    <Message icon="cloud-offline-outline" title="Something went wrong" message={message} announce>
      <Button label="Try again" onPress={onRetry} />
    </Message>
  );
}
