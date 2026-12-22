import { ApiError } from '@/shared/api';
import { momentIn } from '@/shared/format';
import { ErrorText, OfflineBanner } from '@/shared/ui';

type Props = { error: Error | null; generatedAt?: string; timezone: string };

/** Says why the list on screen could not be refreshed, and how old it is. */
export function Outdated({ error, generatedAt, timezone }: Props) {
  if (!error) return null;
  const age = generatedAt ? momentIn(timezone, new Date(generatedAt), new Date()) : undefined;
  if (error instanceof ApiError && error.kind === 'network') {
    return <OfflineBanner lastUpdated={age} />;
  }
  return <ErrorText message={`${error.message}${age ? ` Showing data from ${age}.` : ''}`} />;
}
