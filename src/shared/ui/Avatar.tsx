import { StyleSheet, View } from 'react-native';

import { radius, touchTarget, useColors } from '@/shared/theme';

import { Text } from './Text';

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/);
  const last = words.length > 1 ? words[words.length - 1] : '';
  // By character, not by code unit: a name can start with one that takes two of those.
  return [words[0], last].map((word) => [...(word ?? '')][0] ?? '').join('');
}

/** A person or store by the first letters of its name. The name itself is always beside it. */
export function Avatar({ name }: { name: string }) {
  const colors = useColors();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.circle, { backgroundColor: colors.brandSoft }]}
    >
      <Text size="label" color="brand" strong allowFontScaling={false}>
        {initialsOf(name).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
  },
});
