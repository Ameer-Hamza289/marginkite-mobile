import { useNavigation } from 'expo-router';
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
import { MessageForm, useMessageGuard, useSending } from '../detail/followup/MessageForm';
import { useMarkFollowedUp } from '../detail/followup/useMarkFollowedUp';
import { WasItSent } from '../detail/followup/WasItSent';
import type { Channel } from '../detail/followup/ways';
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

/**
 * The message and its mark, which ask before what was typed is lost. Back to the parcels once marked, or
 * when the person starts again: the news then says the message is no longer right.
 */
function useGuardedMessage(props: Props, contacts: Contacts, unchanged: CourierParcels['parcels']) {
  const { store, courier, onDone } = props;
  const navigation = useNavigation();
  const marking = useMarkFollowedUp(store.id, unchanged);
  const sending = useSending(messageTo(courier.parcels, contacts, store), marking.forgetError);
  const leave = useMessageGuard(sending, marking);
  const toParcels = () => leave(onDone);
  const afterMark = () => {
    // The person may have gone elsewhere meanwhile.
    if (navigation.isFocused()) toParcels();
  };
  const mark = { ...marking, run: (channel: Channel) => marking.run(channel, afterMark) };
  return { mark, sending, toParcels };
}

/** The message once it is known who signs it. */
function CourierMessage({ contacts, ...props }: Props & { contacts: Contacts }) {
  const { courier, rows, ready, refreshing, onRefresh } = props;
  const changed = changedSince(courier.parcels, rows);
  // Only these are still as the message says: the others are not marked, even once it was sent.
  const unchanged = courier.parcels.filter((parcel) => !changed.includes(parcel));
  const { mark, sending, toParcels } = useGuardedMessage(props, contacts, unchanged);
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
        {shownNews ? <NewsSection news={shownNews} onDone={toParcels} /> : null}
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
