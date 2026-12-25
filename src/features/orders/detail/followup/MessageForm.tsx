import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { BottomBar, Button, ButtonRow, Footer, TextField, useLeaveGuard } from '@/shared/ui';

import { Line, Section } from '../Section';
import type { Contacts } from './contacts';
import type { Message } from './message';
import { type Channel, type Way, waysToSend } from './ways';

/** The message as the person changed it, and the app it was last handed to. */
export function useSending(written: Message, onSend: () => void) {
  const [first] = useState(written);
  const [message, setMessage] = useState(written);
  const [opened, setOpened] = useState<Channel | null>(null);

  const send = async ({ channel, open }: Way) => {
    onSend();
    // Before the answer: the iPhone does not always say how its menu was closed.
    setOpened(channel);
    if (!(await open(message))) setOpened(null);
  };
  const isChanged = message.subject !== first.subject || message.body !== first.body;
  return { message, change: setMessage, isChanged, opened, send };
}

export type Sending = ReturnType<typeof useSending>;

const leaving = {
  discard: {
    title: 'Discard your changes to the message?',
    text: 'It has not been sent yet.',
    yes: 'Discard',
    no: 'Keep them',
    destructive: true,
  },
  leaveIt: {
    title: 'Leave while it is being marked?',
    text: 'It goes on without this page. The order then shows whether the courier was asked.',
    yes: 'Leave',
    no: 'Stay',
  },
};

type Marking = { isPending: boolean; isBusy: () => boolean };

/**
 * Asks before changes to the message are lost, or while it is being marked as sent. Once it was handed
 * to another app, what was typed is there. Returns a way to leave without the question.
 */
export function useMessageGuard({ isChanged, opened }: Sending, { isPending, isBusy }: Marking) {
  const filledIn = isChanged && !opened;
  return useLeaveGuard({ filledIn, busy: isPending, isBusy }, leaving);
}

type Props = {
  title: string;
  courier: string | null | undefined;
  contacts: Contacts;
  sending: Sending;
  ready: boolean;
  /** What the message is about is being read again; until then it cannot be sent. */
  reading: boolean;
  /** The first way to send is the main step, unless something else on the page is. */
  isMainStep?: boolean;
  /** Shown above the ways to send once the message was handed to another app. */
  afterwards: (channel: Channel) => ReactNode;
};

function HowToReachPostex() {
  return (
    <Line tone="muted">
      To write to PostEx from here, save its full WhatsApp number or its email in the settings of
      the web dashboard.
    </Line>
  );
}

type WaysProps = Pick<Props, 'ready' | 'reading' | 'isMainStep' | 'afterwards'> & {
  ways: Way[];
  sending: Sending;
};

/** The ways to send, with what to say once the message was handed to another app. */
function WaysToSend({ ways, sending, ready, reading, isMainStep, afterwards }: WaysProps) {
  const { opened, send } = sending;
  return (
    <Footer>
      <BottomBar>
        <View style={styles.bar}>
          {opened ? afterwards(opened) : null}
          <ButtonRow>
            {ways.map((way, index) => (
              <Button
                key={way.channel}
                label={way.label}
                variant={index === 0 && !opened && isMainStep ? 'primary' : 'secondary'}
                disabled={!ready}
                loading={reading}
                onPress={() => void send(way)}
              />
            ))}
          </ButtonRow>
        </View>
      </BottomBar>
    </Footer>
  );
}

/** A message to a courier, to change and send with another app. The ways to send stay under the thumb. */
export function MessageForm({
  title,
  courier,
  contacts,
  sending,
  isMainStep = true,
  ...props
}: Props) {
  const { message, change } = sending;
  const ways = waysToSend(courier, contacts);
  const isPostexUnknown = courier === 'postex' && ways.length === 1;

  return (
    <>
      <Section title={title}>
        <TextField
          label="Subject"
          value={message.subject}
          onChangeText={(subject) => change({ ...message, subject })}
        />
        <TextField
          label="Message"
          value={message.body}
          onChangeText={(body) => change({ ...message, body })}
          multiline
        />
        {isPostexUnknown ? <HowToReachPostex /> : null}
      </Section>
      <WaysToSend ways={ways} sending={sending} isMainStep={isMainStep} {...props} />
    </>
  );
}

const styles = StyleSheet.create({
  bar: { gap: spacing.sm },
});
