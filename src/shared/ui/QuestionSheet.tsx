import { useSyncExternalStore } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, spacing, useColors } from '@/shared/theme';

import { Button } from './Button';
import { type AskedQuestion, questions } from './questions';
import { Text } from './Text';

/** The sheet opens where the last button was, so the second tap of a double tap must not say yes. */
const TOO_SOON_MS = 500;

function Sheet({ question }: { question: AskedQuestion }) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  const { title, text, yes, no, destructive, askedAt, answer } = question;
  const agree = () => {
    if (Date.now() - askedAt >= TOO_SOON_MS) answer(true);
  };

  return (
    <View
      accessibilityViewIsModal
      style={[
        styles.sheet,
        { backgroundColor: colors.surface, paddingBottom: spacing.lg + bottom },
      ]}
    >
      {/* Scrolls on its own, so that the answers stay in sight below a long text. */}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.words}>
        <Text accessibilityRole="header" size="heading">
          {title}
        </Text>
        {text ? <Text color="textMuted">{text}</Text> : null}
      </ScrollView>
      <Button
        label={yes}
        variant={destructive ? 'danger' : 'primary'}
        onPress={agree}
        testID="question-yes"
      />
      <Button
        label={no ?? 'Cancel'}
        variant="secondary"
        onPress={() => answer(false)}
        testID="question-no"
      />
    </View>
  );
}

/** Shows the question that is being asked, over whatever screen is open. The app has one of these. */
export function QuestionSheet() {
  const question = useSyncExternalStore(questions.subscribe, questions.current);
  if (!question) return null;
  const refuse = () => question.answer(false);

  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={refuse}
      testID="question"
    >
      <View style={styles.page}>
        {/* Screen readers have the button for this. */}
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={refuse}
          style={styles.behind}
          testID="question-behind"
        />
        <Sheet question={question} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'flex-end' },
  behind: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  sheet: {
    maxHeight: '88%',
    padding: spacing.xl,
    gap: spacing.md,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  words: { gap: spacing.md, paddingBottom: spacing.sm },
});
