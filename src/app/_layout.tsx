import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, View } from 'react-native';

import { SessionProvider, useSession } from '@/features/auth';
import { NotificationListener } from '@/features/notifications';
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

/** A page that is not listed here would open without logging in. */
const signedInPages = [
  '(tabs)',
  'load-sheet',
  'order/[id]/index',
  'order/[id]/tracking',
  'order/[id]/advance',
  'order/[id]/address',
  'order/[id]/book',
  'order/[id]/cancel',
  'automation/index',
  'automation/activity',
  'automation/[section]',
  'costing/index',
  'costing/calculator',
  'costing/rules',
  'costing/[key]',
  'expenses/index',
  'expenses/new',
  'expenses/[id]',
  'expenses/month/[month]',
  'settings/index',
  'settings/store',
  'settings/invite',
  'settings/member/[id]',
  'shipping/index',
  'shipping/track',
  'stats/index',
  'stats/pick',
  'stats/[period]',
  'strategy/index',
  'strategy/planner',
  'strategy/[advice]',
  'stock',
  'supplies/index',
  'supplies/new',
  'supplies/[id]/index',
  'supplies/[id]/restock',
  'supplies/[id]/count',
  'supplies/[id]/edit',
  'marketing/index',
  'marketing/[campaign]',
  'products/index',
  'products/new',
  'products/[id]',
  'courier-money/index',
  'courier-money/[courier]/[date]',
  'new-order',
  'notifications',
  'several-orders',
  'follow-ups/index',
  'follow-ups/write',
  'order/[id]/reattempt',
  'order/[id]/follow-up',
  'order/[id]/tracking-number',
];

function Navigator() {
  const { state } = useSession();
  if (state.status === 'restoring') return <Starting />;
  const signedIn = state.status === 'signedIn';

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={signedIn} redirectTo="/login">
          {signedInPages.map((name) => (
            <Stack.Screen key={name} name={name} />
          ))}
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={loginOptions} />
        </Stack.Protected>
        {/* Also for someone who has no account yet. */}
        <Stack.Screen name="join" />
      </Stack>
      <NotificationListener />
    </>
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
