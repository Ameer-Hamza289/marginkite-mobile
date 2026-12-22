import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { SessionProvider, useSession } from '@/features/auth';
import { LoadingState } from '@/shared/ui';

function Navigator() {
  const { state } = useSession();
  if (state.status === 'restoring') return <LoadingState label="Starting MarginKite" />;
  const signedIn = state.status === 'signedIn';

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="order/[id]/index" />
        <Stack.Screen name="order/[id]/tracking" />
        <Stack.Screen name="order/[id]/advance" />
        <Stack.Screen name="order/[id]/address" />
        <Stack.Screen name="order/[id]/book" />
        <Stack.Screen name="order/[id]/cancel" />
        <Stack.Screen name="order/[id]/reattempt" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="auto" />
      <Navigator />
    </SessionProvider>
  );
}
