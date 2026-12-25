import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { spacing, useColors } from '@/shared/theme';
import { BottomBar, Button, ChoiceList, Text, TickRow, useAnnounce } from '@/shared/ui';

import { idleText, type StuckParcel } from '../detail/followup/message';
import { type CourierParcels, parcelsInWords } from './stuck';

// The message travels inside a link to WhatsApp or the mail app, and very long links get cut off.
const MOST_PARCELS = 20;

type Props = {
  couriers: CourierParcels[];
  courier: CourierParcels;
  onCourier: (id: string) => void;
  /** The list is the latest, so nobody asks about a parcel that has moved on. */
  ready: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onWrite: (parcels: StuckParcel[]) => void;
};

/** All are ticked until the person changes it, up to what fits in one message. */
function useTicked(parcels: StuckParcel[]) {
  const [changed, setChanged] = useState<ReadonlyMap<string, boolean>>(new Map());
  const first = new Set(parcels.slice(0, MOST_PARCELS).map(({ tracking }) => tracking));
  const isTicked = (tracking: string) => changed.get(tracking) ?? first.has(tracking);
  const toggle = (tracking: string) =>
    setChanged((before) => new Map(before).set(tracking, !isTicked(tracking)));
  return { isTicked, toggle, chosen: parcels.filter(({ tracking }) => isTicked(tracking)) };
}

function ParcelRow({
  parcel,
  ticked,
  onToggle,
}: {
  parcel: StuckParcel;
  ticked: boolean;
  onToggle: () => void;
}) {
  const { order, tracking, city, followUp } = parcel;
  return (
    <TickRow
      title={`${order} · ${followUp.title}`}
      details={[tracking, city, followUp.latest].filter(Boolean).join(' · ')}
      value={idleText(followUp.idleHours)}
      ticked={ticked}
      onToggle={onToggle}
    />
  );
}

function limitNote(count: number, ticked: number): string | undefined {
  if (ticked > MOST_PARCELS) return `Choose ${MOST_PARCELS} parcels at most.`;
  if (count <= MOST_PARCELS) return undefined;
  const rest = count - ticked;
  return `${ticked} are ticked, as one message holds ${MOST_PARCELS} at most. Ask about the other ${rest} in a second message.`;
}

/** The parcels a courier does nothing with, to leave out the ones not to ask about. */
export function PickParcels(props: Props) {
  const { couriers, courier, onCourier, ready, refreshing, onRefresh, onWrite } = props;
  const colors = useColors();
  const { chosen, isTicked, toggle } = useTicked(courier.parcels);
  const isTooMany = chosen.length > MOST_PARCELS;
  const note = limitNote(courier.parcels.length, chosen.length);
  useAnnounce(isTooMany ? note : undefined);

  return (
    <>
      <FlatList
        testID="stuck-parcels"
        data={courier.parcels}
        keyExtractor={({ tracking }) => tracking}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            {couriers.length > 1 ? (
              <ChoiceList choices={couriers} chosen={courier.id} onChoose={onCourier} />
            ) : null}
            <Text color="textMuted">
              {`Nothing has happened with these for too long. Ask ${courier.name} about them in one message.`}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <ParcelRow
            parcel={item}
            ticked={isTicked(item.tracking)}
            onToggle={() => toggle(item.tracking)}
          />
        )}
      />
      <BottomBar>
        {note ? <Text style={styles.note}>{note}</Text> : null}
        <Button
          label={
            chosen.length
              ? `Write to ${courier.name} about ${parcelsInWords(chosen.length)}`
              : 'Tick a parcel first'
          }
          disabled={!ready || !chosen.length || isTooMany}
          onPress={() => onWrite(chosen)}
        />
      </BottomBar>
    </>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, paddingTop: 0, gap: spacing.sm },
  header: { gap: spacing.sm, paddingBottom: spacing.sm },
  note: { paddingBottom: spacing.sm },
});
