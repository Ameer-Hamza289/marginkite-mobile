import { StyleSheet, Text } from 'react-native';

import type { Me, useSwitchStore } from '@/features/auth';
import { fontSize, useColors } from '@/shared/theme';
import { Button, Card } from '@/shared/ui';

type Props = { me: Me; switchStore: ReturnType<typeof useSwitchStore> };

export function StoreList({ me, switchStore }: Props) {
  const colors = useColors();

  if (!me.store) {
    return (
      <Card>
        <Text style={[styles.text, { color: colors.text }]}>
          This account has no store yet. You can create one on the MarginKite website.
        </Text>
      </Card>
    );
  }

  return (
    <Card>
      {me.stores.map(({ id, name }) => {
        const open = id === me.store?.id;
        return (
          <Button
            key={id}
            label={name}
            accessibilityLabel={open ? `${name}, open` : name}
            selected={open}
            variant={open ? 'primary' : 'secondary'}
            loading={switchStore.isPending && switchStore.variables === id}
            onPress={() => {
              if (!open && !switchStore.isPending) switchStore.mutate(id);
            }}
          />
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({ text: { fontSize: fontSize.body } });
