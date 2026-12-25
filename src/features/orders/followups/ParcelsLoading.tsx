import { ErrorState, LoadingState } from '@/shared/ui';

type Props = {
  error: Error | null;
  onRetry: () => void;
  /** The outline of what is coming: the list to pick from, or the page to write on. */
  shape: 'list' | 'page';
};

/** In place of the parcels until they are read. */
export function ParcelsLoading({ error, onRetry, shape }: Props) {
  if (error) {
    return (
      <ErrorState title="Could not load your parcels" message={error.message} onRetry={onRetry} />
    );
  }
  return <LoadingState label="Loading your parcels" shape={shape} />;
}
