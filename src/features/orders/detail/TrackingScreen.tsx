import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { whenText } from '@/shared/format';
import { spacing, useColors } from '@/shared/theme';
import { Button, ErrorText } from '@/shared/ui';

import { openLink } from './contact';
import { type OrderContext, OrderView } from './OrderView';
import type { OrderDetail } from './schemas';
import { Line, Section } from './Section';

function ScanList({ info, timezone }: { info: OrderDetail['trackingInfo']; timezone: string }) {
  if (!info) {
    return <Line tone="muted">This courier is not connected, so its scans cannot be shown.</Line>;
  }
  const newestFirst = [...(info.history ?? [])].reverse();
  if (!newestFirst.length) return info.error ? null : <Line tone="muted">No scans yet</Line>;
  const now = new Date();

  return newestFirst.map((scan, index) => (
    <Section key={index} title={scan.at ? whenText(timezone, scan.at, now) : 'Time unknown'}>
      <Line>{scan.message}</Line>
    </Section>
  ));
}

function Scans({ order, timezone, refreshing, onRefresh }: OrderContext) {
  const colors = useColors();
  const { trackingInfo, trackUrl } = order;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
      }
    >
      {trackingInfo?.error ? (
        <>
          <ErrorText message={`The courier did not answer: ${trackingInfo.error}`} />
          <Button label="Try again" variant="secondary" onPress={onRefresh} />
        </>
      ) : null}
      <ScanList info={trackingInfo} timezone={timezone} />
      {/* The link comes from the server; only a web page may be opened. */}
      {trackUrl?.startsWith('https://') ? (
        <Button label="Open courier page" onPress={() => openLink(trackUrl)} />
      ) : null}
    </ScrollView>
  );
}

export function TrackingScreen() {
  return <OrderView title="Tracking">{(context) => <Scans {...context} />}</OrderView>;
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
});
