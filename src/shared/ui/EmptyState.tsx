import { Message } from './Message';

export function EmptyState({ title, message }: { title: string; message: string }) {
  return <Message title={title} message={message} />;
}
