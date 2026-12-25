import { StyleSheet, View } from 'react-native';

import { iconSize, spacing, useColors } from '@/shared/theme';
import { Button, Icon, type IconName, Text, useAnnounce } from '@/shared/ui';

import type { Stage } from './rules';

type Props = {
  term: string;
  stage: Stage;
  /** Opens every order, when this tab is not already all of them. */
  onShowAll?: () => void;
};

/** An empty tab an owner checks every day is good news, so it says so. */
const nothingWaiting: Partial<Record<Stage, string>> = {
  to_confirm: 'Nothing to confirm',
  to_book: 'Nothing to book',
  flagged: 'Nothing needs attention',
};

type Look = { icon: IconName; title: string; button: string };

function lookOf(term: string, stage: Stage): Look {
  const searched = term.trim();
  if (searched) {
    return {
      icon: 'search',
      title: `No order here matches "${searched}"`,
      button: 'Search all orders',
    };
  }
  return {
    icon: 'checkmark-done-outline',
    title: nothingWaiting[stage] ?? 'No orders here',
    button: 'Show all orders',
  };
}

export function NoOrders({ term, stage, onShowAll }: Props) {
  const colors = useColors();
  const look = lookOf(term, stage);
  useAnnounce(term.trim() ? 'No matching orders' : undefined);

  return (
    <View style={styles.block}>
      <Icon name={look.icon} size={iconSize.md} color={colors.textMuted} />
      <Text color="textMuted" style={styles.title}>
        {look.title}
      </Text>
      {onShowAll ? <Button label={look.button} variant="secondary" onPress={onShowAll} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center', padding: spacing.xxl, gap: spacing.md },
  title: { textAlign: 'center' },
});
