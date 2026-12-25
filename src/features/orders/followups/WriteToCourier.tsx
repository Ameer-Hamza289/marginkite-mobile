import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { spacing, useColors } from '@/shared/theme';
import { Button, ErrorState, LoadingState, useAnnounce, WithFooter } from '@/shared/ui';

import type { Store } from '../create/store';
import { type Contacts, useContacts } from '../detail/followup/contacts';
import { messageTo } from '../detail/followup/message';
import { MessageForm, useSending } from '../detail/followup/MessageForm';
import { type MarkFollowedUp, useMarkFollowedUp } from '../detail/followup/useMarkFollowedUp';
import { WasItSent } from '../detail/followup/WasItSent';
import { Line, Section } from '../detail/Section';
import type { OrderRow } from '../schemas';
import { areAllAsked, changedSince, type CourierParcels, parcelsInWords } from './stuck';

type News = { title: string; text: string; tone?: 'warning'; button: string };

/** What the latest orders say about the parcels of the message, if that matters to the person. */
function newsFor({ parcels }: CourierParcels, rows: OrderRow[], mark: MarkFollowedUp): News | null {
  // While they are being marked, the difference is the mark itself.
  if (mark.isPending) return null;
  // The answer got lost, but the server did remember it.
  if (mark.error && areAllAsked(parcels, rows)) {
    const what = parcelsInWords(parcels.length);
    return { title: 'All done', text: `Marked ${what} as followed up.`, button: 'Done' };
  }
  const changed = changedSince(parcels, rows);
  if (!changed.length) return null;
  return {
    title: 'There is other news now',
    text: `About ${changed.join(', ')}.`,
    tone: 'warning',
    button: 'Start again with the latest',
  };
}

type Props = {
  store: Store;
  courier: CourierParcels;
  /** The orders as they are now. */
  rows: OrderRow[];
  ready: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onDone: () => void;
};

/** The message once it is known who signs it. */
function CourierMessage({ contacts, ...props }: Props & { contacts: Contacts }) {
  const { store, courier, rows, ready, refreshing, onRefresh, onDone } = props;
  const colors = useColors();
  const mark = useMarkFollowedUp(store.id, courier.parcels, onDone);
  const sending = useSending(messageTo(courier.parcels, contacts, store), mark.forgetError);
  const news = newsFor(courier, rows, mark);
  useAnnounce(news ? `${news.title}. ${news.text}` : undefined);
  const what = parcelsInWords(courier.parcels.length);

  return (
    <WithFooter>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
        }
      >
        {news ? (
          <Section title={news.title}>
            <Line tone={news.tone}>{news.text}</Line>
            <Button label={news.button} variant="secondary" onPress={onDone} />
          </Section>
        ) : null}
        <MessageForm
          title={`${what} · ${courier.name}`}
          courier={courier.id}
          contacts={contacts}
          sending={sending}
          ready={ready && !news}
          afterwards={(channel) =>
            news ? null : <WasItSent what={what} mark={mark} channel={channel} />
          }
        />
      </ScrollView>
    </WithFooter>
  );
}

/** One message about several parcels of a courier. */
export function WriteToCourier(props: Props) {
  const { data: contacts, error, refetch } = useContacts(props.store.id);

  if (contacts) return <CourierMessage {...props} contacts={contacts} />;
  if (error) {
    return (
      <ErrorState
        title="Could not get the courier's contact details"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }
  return <LoadingState label="Writing the message" shape="page" />;
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingTop: 0, gap: spacing.md },
});
