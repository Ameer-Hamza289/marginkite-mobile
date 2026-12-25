import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontSize, InkProvider, inkColors, radius, spacing, useColors } from '@/shared/theme';
import { KeyboardSpace, Logo, Text } from '@/shared/ui';

import { LoginForm } from './LoginForm';

/** The headline would push the log-in button behind the keyboard on a shorter phone or with larger text. */
const ROOM_FOR_HEADLINE = { height: 760, fontScale: 1.3 };

function Welcome() {
  const { height, fontScale } = useWindowDimensions();
  const hasRoom = height >= ROOM_FOR_HEADLINE.height && fontScale <= ROOM_FOR_HEADLINE.fontScale;
  return (
    <InkProvider value>
      <View style={styles.welcome}>
        <View style={styles.brand}>
          <Logo size={fontSize.display} />
          <Text accessibilityRole="header" testID="screen-title-marginkite" size="heading">
            MarginKite
          </Text>
        </View>
        {hasRoom ? <Text size="title">Run your store from your pocket</Text> : null}
      </View>
    </InkProvider>
  );
}

export function LoginScreen() {
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();

  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <KeyboardSpace>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: top }]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          bounces={false}
        >
          <Welcome />
          <View
            style={[
              styles.sheet,
              { backgroundColor: colors.background, paddingBottom: spacing.xl + bottom },
            ]}
          >
            <LoginForm />
          </View>
        </ScrollView>
      </KeyboardSpace>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: inkColors.background },
  content: { flexGrow: 1 },
  welcome: { padding: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.xl },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sheet: {
    flexGrow: 1,
    padding: spacing.xl,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
});
