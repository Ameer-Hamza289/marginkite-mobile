import { StyleSheet, Text } from 'react-native';

import type { Me, useSwitchStore } from '@/features/auth';
import { fontSize, useColors } from '@/shared/theme';
import { Card, ChoiceList } from '@/shared/ui';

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

  const open = me.store.id;
  return (
    <Card title="Store">
      <ChoiceList
        choices={me.stores}
        chosen={open}
        chosenHint="open"
        busy={switchStore.isPending ? switchStore.variables : undefined}
        onChoose={(id) => {
          if (id !== open && !switchStore.isPending) switchStore.mutate(id);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({ text: { fontSize: fontSize.body } });
