import { Text } from './Text';
import { useAnnounce } from './useAnnounce';

/** A line saying what went wrong, shown and read out. Renders nothing when nothing did. */
export function ErrorText({ message }: { message?: string }) {
  useAnnounce(message);
  if (!message) return null;

  return (
    <Text accessibilityRole="alert" color="danger">
      {message}
    </Text>
  );
}
