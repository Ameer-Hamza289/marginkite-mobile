import type { Me, useSwitchStore } from '@/features/auth';
import { Card, ChoiceList, Text } from '@/shared/ui';

type Props = { me: Me; switchStore: ReturnType<typeof useSwitchStore> };

export function StoreList({ me, switchStore }: Props) {
  if (!me.store) {
    return (
      <Card>
        <Text>This account has no store yet. You can create one on the MarginKite website.</Text>
      </Card>
    );
  }

  // A list to pick from with one entry looks like something to do, and pressing it does nothing.
  if (me.stores.length <= 1) {
    return (
      <Card title="Store" icon="storefront-outline">
        <Text>{me.store.name}</Text>
      </Card>
    );
  }

  const open = me.store.id;
  return (
    <Card title="Store" icon="storefront-outline">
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
