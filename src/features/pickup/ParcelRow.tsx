import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { money } from '@/shared/format';
import { iconSize, radius, spacing, useColors } from '@/shared/theme';
import { Icon, Text } from '@/shared/ui';

import type { Parcel } from './schemas';

type Props = {
  parcel: Parcel;
  currency: string;
  ticked: boolean;
  isOnSheet: boolean;
  onToggle: () => void;
};

const joined = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');

/** A parcel that can be ticked for the load sheet. */
export function ParcelRow({ parcel, currency, ticked, isOnSheet, onToggle }: Props) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const { tracking, order, customer, city, status, cod } = parcel;
  const title = joined(order || tracking, customer);
  const details = joined(order ? tracking : null, city, isOnSheet ? 'On your load sheet' : status);
  const collects = cod ? money(cod, currency) : 'Paid';

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={[title, details, collects].filter(Boolean).join(', ')}
      accessibilityState={{ checked: ticked }}
      onPress={onToggle}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <Icon
        name={ticked ? 'checkbox' : 'square-outline'}
        size={iconSize.md}
        color={ticked ? colors.brand : colors.inputBorder}
      />
      <View style={[styles.words, { flexBasis: 140 * fontScale }]}>
        <Text strong>{title}</Text>
        <Text size="label" color="textMuted">
          {details}
        </Text>
      </View>
      <Text strong style={styles.money}>
        {collects}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    // At a large font size the amount moves below the words, instead of squeezing them.
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  words: { flexGrow: 1, flexShrink: 1 },
  money: { fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.6 },
});
