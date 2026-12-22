import { Linking, ScrollView, StyleSheet } from 'react-native';

import { whenText } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { Button, ErrorText } from '@/shared/ui';

import { type OrderContext, OrderView } from './OrderView';
import { Line, Section } from './Section';

function Scans({ order, timezone }: OrderContext) {
  const { trackingInfo, trackUrl } = order;
  const scans = trackingInfo?.history ?? [];
  const now = new Date();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {trackingInfo?.error ? (
        <ErrorText message={`The courier did not answer: ${trackingInfo.error}`} />
      ) : null}
      {!trackingInfo?.error && !scans.length ? <Line tone="muted">No scans yet</Line> : null}
      {scans.map((scan, index) => (
        <Section key={index} title={scan.at ? whenText(timezone, scan.at, now) : 'Time unknown'}>
          <Line>{scan.message}</Line>
        </Section>
      ))}
      {/* The link comes from the server; only a web page may be opened. */}
      {trackUrl?.startsWith('https://') ? (
        <Button label="Open courier page" onPress={() => void Linking.openURL(trackUrl)} />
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
