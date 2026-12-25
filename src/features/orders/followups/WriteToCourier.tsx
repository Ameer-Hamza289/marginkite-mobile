import { ScrollView, StyleSheet } from 'react-native';

import { spacing } from '@/shared/theme';
import {
  PullToRefresh,
  Button,
  ErrorState,
  LoadingState,
  useAnnounce,
  WithFooter,
} from '@/shared/ui';

import type { Store } from '../create/store';
import { type Contacts, useContacts } from '../detail/followup/contacts';
import { messageTo } from '../detail/followup/message';
import { MessageForm, useSending } from '../detail/followup/MessageForm';
import { useMarkFollowedUp } from '../detail/followup/useMarkFollowedUp';
import { WasItSent } from '../detail/followup/WasItSent';
import { Line, Section } from '../detail/Section';
import type { OrderRow } from '../schemas';
import { leftOutOfMark, type News, newsFor } from './news';
import { changedSince, type CourierParcels, parcelsInWords } from './stuck';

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

/** The one thing to do about the news, when there is nothing left to mark. */
function NewsSection({ news, onDone }: { news: News; onDone: () => void }) {
  useAnnounce(`${news.title}. ${news.text}`);
  return (
    <Section title={news.title}>
      <Line tone={news.kind === 'changed' ? 'warning' : undefined}>{news.text}</Line>
      <Button label={news.button} onPress={onDone} />
    </Section>
  );
}

/** The message once it is known who signs it. */
function CourierMessage({ contacts, ...props }: Props & { contacts: Contacts }) {
  const { store, courier, rows, ready, refreshing, onRefresh, onDone } = props;
  const changed = changedSince(courier.parcels, rows);
  // Only these are still as the message says: the others are not marked, even once it was sent.
  const unchanged = courier.parcels.filter((parcel) => !changed.includes(parcel));
  const mark = useMarkFollowedUp(store.id, unchanged, onDone);
  const sending = useSending(messageTo(courier.parcels, contacts, store), mark.forgetError);
  const news = newsFor(changed, rows, mark);
  // The person may have sent it already: then news about some parcels only leaves those out.
  const marksTheRest = Boolean(sending.opened && news?.kind === 'changed' && unchanged.length);
  const shownNews = marksTheRest ? null : news;

  return (
    <WithFooter>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        // An iPhone's number keyboard has no key that closes it, and covers the bar.
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        refreshControl={<PullToRefresh refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {shownNews ? <NewsSection news={shownNews} onDone={onDone} /> : null}
        <MessageForm
          title={`${parcelsInWords(courier.parcels.length)} · ${courier.name}`}
          courier={courier.id}
          contacts={contacts}
          sending={sending}
          ready={ready && !news}
          reading={refreshing}
          isMainStep={!shownNews}
          afterwards={(channel) =>
            shownNews ? null : (
              <WasItSent
                what={parcelsInWords(unchanged.length)}
                mark={mark}
                channel={channel}
                note={changed.length ? leftOutOfMark(changed) : undefined}
              />
            )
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
