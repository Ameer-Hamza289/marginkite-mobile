import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { iconSize, radius, spacing, useColors } from '@/shared/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { useAnnounce } from './useAnnounce';

type Props = {
  icon: IconName;
  title: string;
  message: string;
  /** Have screen readers read the message out as soon as it appears. */
  announce?: boolean;
  children?: ReactNode;
};

/** The centred block shared by the empty and error states. */
export function Message({ icon, title, message, announce, children }: Props) {
  const colors = useColors();
  useAnnounce(announce ? message : undefined);

  return (
    <ScrollView contentContainerStyle={styles.block}>
      <View style={[styles.icon, { backgroundColor: colors.brandSoft }]}>
        <Icon name={icon} size={iconSize.md} color={colors.brand} />
      </View>
      <Text accessibilityRole="header" size="heading" style={styles.centred}>
        {title}
      </Text>
      <Text
        accessibilityRole={announce ? 'alert' : undefined}
        color="textMuted"
        style={styles.centred}
      >
        {message}
      </Text>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  block: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  icon: { padding: spacing.lg, borderRadius: radius.round },
  centred: { textAlign: 'center' },
});
