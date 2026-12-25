import { useRouter } from 'expo-router';

import { EmptyState, Screen } from '@/shared/ui';

/** In place of Expo's developer screen, for a link to a page the app does not have. */
export function NotFoundScreen() {
  const router = useRouter();

  return (
    <Screen title="Not found">
      <EmptyState
        icon="compass-outline"
        title="This page is not in MarginKite"
        message="The link may be old or mistyped."
        action={{ label: 'Go to Home', onPress: () => router.replace('/') }}
      />
    </Screen>
  );
}
