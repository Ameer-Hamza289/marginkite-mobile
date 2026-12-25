import { config } from '@/shared/config';
import { openLink } from '@/shared/links';
import { Button, Card, DetailRow, Text } from '@/shared/ui';

import type { StoreSettings } from './api';

type RowProps = { name: string; what: string; isConnected: boolean; info?: string | null };

const Connection = ({ name, what, isConnected, info }: RowProps) => (
  <DetailRow
    title={name}
    details={(isConnected && info) || what}
    value={isConnected ? 'Connected' : 'Not connected'}
    tone={isConnected ? 'good' : undefined}
  />
);

type Props = { settings: StoreSettings; mayManage: boolean };

/** What the store is connected to. Keys are entered on the website, so no phone ever holds one. */
export function Connections({ settings: { connections, couriers }, mayManage }: Props) {
  const { shopify, meta } = connections;
  return (
    <Card title="Connections" icon="link-outline">
      <Connection
        name="Shopify"
        what="Orders, products and stock"
        isConnected={shopify.connected}
        info={shopify.shop}
      />
      <Connection
        name="Meta Ads"
        what="Ad spend and campaigns"
        isConnected={meta.connected}
        info={meta.adAccount}
      />
      {couriers.map(({ id, name, connected, info }) => (
        <Connection
          key={id}
          name={name}
          what="Booking and tracking"
          isConnected={connected}
          info={info}
        />
      ))}
      {mayManage ? (
        <>
          <Text size="label" color="textMuted">
            Connecting needs keys, which are entered on the website and never kept on a phone.
          </Text>
          <Button
            label="Manage on the website"
            variant="quiet"
            icon="open-outline"
            onPress={() => void openLink(`${config.apiUrl}/#settings`)}
          />
        </>
      ) : null}
    </Card>
  );
}
