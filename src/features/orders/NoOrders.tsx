import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { iconSize, spacing, useColors } from '@/shared/theme';
import { Button, Icon, type IconName, Text, useAnnounce } from '@/shared/ui';

import type { Stage } from './rules';

type Props = {
  term: string;
  stage: Stage;
  /** Whether the store has any order at all, in any tab. */
  anyOrders: boolean;
  /** Opens every order, when this tab is not already all of them. */
  onShowAll?: () => void;
};

/** An empty tab an owner checks every day is good news, so it says so. */
const nothingWaiting: Partial<Record<Stage, string>> = {
  to_confirm: 'Nothing to confirm',
  to_book: 'Nothing to book',
  flagged: 'Nothing needs attention',
};

type Look = { icon: IconName; title: string; message?: string; button: string };

function lookOf(term: string, stage: Stage, anyOrders: boolean): Look {
  const searched = term.trim();
  if (searched) {
    return {
      icon: 'search',
      title: `No order here matches "${searched}"`,
      button: 'Search all orders',
    };
  }
  if (!anyOrders) {
    return {
      icon: 'receipt-outline',
      title: 'No orders yet',
      message: 'New orders from Shopify show up here. You can also add one yourself.',
      button: 'Add an order',
    };
  }
  return {
    icon: 'checkmark-done-outline',
    title: nothingWaiting[stage] ?? 'No orders here',
    button: 'Show all orders',
  };
}

export function NoOrders({ term, stage, anyOrders, onShowAll }: Props) {
  const colors = useColors();
  const router = useRouter();
  const look = lookOf(term, stage, anyOrders);
  useAnnounce(term.trim() ? 'No matching orders' : undefined);
  // A new store's list says why it is empty, and the one thing it can do now.
  const next = look.message ? () => router.push('/new-order') : onShowAll;

  return (
    <View style={styles.block}>
      <Icon name={look.icon} size={iconSize.md} color={colors.textMuted} />
      <Text
        strong={Boolean(look.message)}
        color={look.message ? 'text' : 'textMuted'}
        style={styles.centred}
      >
        {look.title}
      </Text>
      {look.message ? (
        <Text color="textMuted" style={styles.centred}>
          {look.message}
        </Text>
      ) : null}
      {next ? <Button label={look.button} variant="secondary" onPress={next} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center', padding: spacing.xxl, gap: spacing.md },
  centred: { textAlign: 'center' },
});
