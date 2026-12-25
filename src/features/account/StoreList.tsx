import type { Me, useSwitchStore } from '@/features/auth';
import { Card, ChoiceList, Text } from '@/shared/ui';

type Props = { me: Me; switchStore: ReturnType<typeof useSwitchStore> };

export function StoreList({ me, switchStore }: Props) {
  if (!me.store) {
    return (
      <Card>
        <Text>
          This account has no store yet. Join one with an invite link, or create one on the
          MarginKite website.
        </Text>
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
