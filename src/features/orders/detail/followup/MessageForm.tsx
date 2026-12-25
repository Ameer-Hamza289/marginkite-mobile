import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { BottomBar, Button, ButtonRow, Footer, TextField } from '@/shared/ui';

import { Line, Section } from '../Section';
import type { Contacts } from './contacts';
import type { Message } from './message';
import { type Channel, type Way, waysToSend } from './ways';

/** The message as the person changed it, and the app it was last handed to. */
export function useSending(written: Message, onSend: () => void) {
  const [message, setMessage] = useState(written);
  const [opened, setOpened] = useState<Channel | null>(null);

  const send = async ({ channel, open }: Way) => {
    onSend();
    // Before the answer: the iPhone does not always say how its menu was closed.
    setOpened(channel);
    if (!(await open(message))) setOpened(null);
  };
  return { message, change: setMessage, opened, send };
}

export type Sending = ReturnType<typeof useSending>;

type Props = {
  title: string;
  courier: string | null | undefined;
  contacts: Contacts;
  sending: Sending;
  ready: boolean;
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

/** A message to a courier, to change and send with another app. The ways to send stay under the thumb. */
export function MessageForm(props: Props) {
  const { title, courier, contacts, sending, ready, isMainStep = true, afterwards } = props;
  const { message, change, opened, send } = sending;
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
                  onPress={() => void send(way)}
                />
              ))}
            </ButtonRow>
          </View>
        </BottomBar>
      </Footer>
    </>
  );
}

const styles = StyleSheet.create({
  bar: { gap: spacing.sm },
});
