import { StyleSheet, View } from 'react-native';

import type { Page } from '@/features/business';
import { spacing } from '@/shared/theme';
import { Button, Card, ErrorText, Pill, ProductPicture, questions, Text } from '@/shared/ui';

import type { Product } from './api';
import type { useProductChanges } from './useProductChanges';
import { statusOf } from './words';

const hide = {
  to: 'DRAFT',
  label: 'Hide from the store',
  title: 'Hide this product?',
  text: 'Customers no longer see it. You can publish it again at any time.',
  yes: 'Hide',
} as const;
const publish = {
  to: 'ACTIVE',
  label: 'Publish',
  title: 'Publish this product?',
  text: 'Customers can see and buy it in your store.',
  yes: 'Publish',
} as const;

type Props = { page: Page<Product>; saving: ReturnType<typeof useProductChanges> };

/** What the product is, and whether customers see it. */
export function Visibility({ page, saving }: Props) {
  const { title, status, media } = page.data;
  const { run, isPending, problem } = saving;
  const { text, tone } = statusOf(status);
  const next = status === 'ACTIVE' ? hide : publish;

  const change = async () => {
    const isSure = await questions.ask({
      title: next.title,
      text: `${title}\n\n${next.text}`,
      yes: next.yes,
    });
    if (isSure) run([{ status: next.to }]);
  };
  return (
    <Card>
      <View style={styles.row}>
        <ProductPicture url={media.find(({ url }) => url)?.url} />
        <View style={styles.words}>
          <Text strong>{title}</Text>
          <Pill text={text} tone={tone} />
        </View>
      </View>
      <ErrorText message={problem} />
      <Button
        label={next.label}
        variant="secondary"
        loading={isPending}
        disabled={page.isOutdated}
        onPress={() => void change()}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1, gap: spacing.sm },
});
