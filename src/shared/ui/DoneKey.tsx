import { useId } from 'react';
import {
  InputAccessoryView,
  Keyboard,
  type KeyboardTypeOptions,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { spacing, touchTarget, useColors } from '@/shared/theme';

import { Text } from './Text';

/** The iPhone's number pads, which have no key to close them. */
const padsWithoutReturn = new Set<KeyboardTypeOptions>([
  'number-pad',
  'decimal-pad',
  'numeric',
  'phone-pad',
]);

/**
 * A Done key above an iPhone number pad, as such a pad has no key to close it and would otherwise
 * cover the page and its next step. Other keyboards, and Android's, close by themselves.
 */
export function useDoneKey(keyboardType: KeyboardTypeOptions | undefined) {
  const id = useId();
  if (Platform.OS !== 'ios' || !keyboardType || !padsWithoutReturn.has(keyboardType)) return {};
  return { inputAccessoryViewID: id, doneKey: <DoneKey id={id} /> };
}

function DoneKey({ id }: { id: string }) {
  const colors = useColors();
  return (
    <InputAccessoryView nativeID={id}>
      <View
        style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close the keyboard"
          onPress={() => Keyboard.dismiss()}
          style={styles.key}
        >
          <Text strong color="brand">
            Done
          </Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

const styles = StyleSheet.create({
  bar: { alignItems: 'flex-end', borderTopWidth: 1, paddingHorizontal: spacing.lg },
  key: { minHeight: touchTarget, justifyContent: 'center' },
});
