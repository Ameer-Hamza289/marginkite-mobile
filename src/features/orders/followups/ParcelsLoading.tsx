import { ErrorState, LoadingState } from '@/shared/ui';

type Props = { error: Error | null; onRetry: () => void };

/** In place of the parcels until they are read. */
export function ParcelsLoading({ error, onRetry }: Props) {
  if (error) return <ErrorState message={error.message} onRetry={onRetry} />;
  return <LoadingState label="Loading your parcels" />;
}
