import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, View } from 'react-native';

import { SessionProvider, useSession } from '@/features/auth';
import { useColors } from '@/shared/theme';
import { LoadingState, QuestionSheet } from '@/shared/ui';

/**
 * A light clock on the login screen's dark colour. An iPhone takes this from the route and ignores the
 * `StatusBar` component, which the login screen has for Android.
 */
const loginOptions = Platform.OS === 'ios' ? { statusBarStyle: 'light' as const } : undefined;

/** Follows the opening picture, on the same colour, until the saved login is read. */
function Starting() {
  const { background } = useColors();
  return (
    <View testID="starting" style={[styles.fill, { backgroundColor: background }]}>
      <LoadingState label="Starting MarginKite" />
    </View>
  );
}

function Navigator() {
  const { state } = useSession();
  if (state.status === 'restoring') return <Starting />;
  const signedIn = state.status === 'signedIn';

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="load-sheet" />
        <Stack.Screen name="order/[id]/index" />
        <Stack.Screen name="order/[id]/tracking" />
        <Stack.Screen name="order/[id]/advance" />
        <Stack.Screen name="order/[id]/address" />
        <Stack.Screen name="order/[id]/book" />
        <Stack.Screen name="order/[id]/cancel" />
        <Stack.Screen name="expenses/index" />
        <Stack.Screen name="expenses/new" />
        <Stack.Screen name="expenses/[id]" />
        <Stack.Screen name="expenses/month/[month]" />
        <Stack.Screen name="shipping/index" />
        <Stack.Screen name="shipping/track" />
        <Stack.Screen name="stats/index" />
        <Stack.Screen name="stats/pick" />
        <Stack.Screen name="stats/[period]" />
        <Stack.Screen name="strategy/index" />
        <Stack.Screen name="strategy/planner" />
        <Stack.Screen name="strategy/[advice]" />
        <Stack.Screen name="supplies/index" />
        <Stack.Screen name="supplies/new" />
        <Stack.Screen name="supplies/[id]/index" />
        <Stack.Screen name="supplies/[id]/restock" />
        <Stack.Screen name="supplies/[id]/count" />
        <Stack.Screen name="supplies/[id]/edit" />
        <Stack.Screen name="marketing/index" />
        <Stack.Screen name="marketing/[campaign]" />
        <Stack.Screen name="products/index" />
        <Stack.Screen name="products/[id]" />
        <Stack.Screen name="courier-money/index" />
        <Stack.Screen name="courier-money/[courier]/[date]" />
        <Stack.Screen name="new-order" />
        <Stack.Screen name="several-orders" />
        <Stack.Screen name="follow-ups/index" />
        <Stack.Screen name="follow-ups/write" />
        <Stack.Screen name="order/[id]/reattempt" />
        <Stack.Screen name="order/[id]/follow-up" />
        <Stack.Screen name="order/[id]/tracking-number" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={loginOptions} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="auto" />
      <Navigator />
      <QuestionSheet />
    </SessionProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
