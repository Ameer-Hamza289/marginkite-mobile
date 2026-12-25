import { useRouter } from 'expo-router';

import { mayManageStore } from '@/features/auth';
import { StorePage } from '@/features/business';
import { Button, Card, FigureRow, Text } from '@/shared/ui';

import { readStoreSettings, type StoreSettings } from './api';
import { Connections } from './Connections';
import { Invites, Members } from './Team';

function StoreDetails({ store, mayManage }: { store: StoreSettings['store']; mayManage: boolean }) {
  const router = useRouter();
  return (
    <Card title="Store" icon="storefront-outline">
      <FigureRow label="Name" value={store.name} />
      <FigureRow label="Currency" value={store.currency} />
      <FigureRow label="Time zone" value={store.timezone} />
      {store.localeSet ? null : (
        <Text size="label" color="textMuted">
          The currency and time zone are a guess until Shopify is connected or someone sets them.
        </Text>
      )}
      {mayManage ? (
        <Button
          label="Edit store"
          variant="secondary"
          onPress={() => router.push('/settings/store')}
        />
      ) : null}
    </Card>
  );
}

/** The store itself, what it is connected to and who works in it. */
export function SettingsScreen() {
  return (
    <StorePage title="Settings" parent="/business" read={readStoreSettings}>
      {({ data, store, isOutdated }) => {
        const mayManage = mayManageStore(store.role);
        const team = { settings: data, mayManage, timezone: store.timezone, isOutdated };
        return (
          <>
            <StoreDetails store={data.store} mayManage={mayManage} />
            <Members {...team} />
            <Invites {...team} />
            <Connections settings={data} mayManage={mayManage} />
          </>
        );
      }}
    </StorePage>
  );
}
