import { type ReactNode, useState } from 'react';

import { Button, TextField } from '@/shared/ui';

import { Line, Section } from '../Section';
import type { Contacts } from './contacts';
import type { Message } from './message';
import { type Channel, type Way, waysToSend } from './ways';

type Props = {
  title: string;
  courier: string | null | undefined;
  contacts: Contacts;
  /** What it starts with; the person can change it. */
  written: Message;
  ready: boolean;
  /** Shown once the message was handed to another app. */
  afterwards: (channel: Channel) => ReactNode;
};

/** A message to a courier, to change and send with another app. */
export function MessageForm({ title, courier, contacts, written, ready, afterwards }: Props) {
  const [message, setMessage] = useState(written);
  const [opened, setOpened] = useState<Channel | null>(null);
  const ways = waysToSend(courier, contacts);
  const isPostexUnknown = courier === 'postex' && ways.length === 1;

  const send = async ({ channel, open }: Way) => {
    // Before the answer: the iPhone does not always say how its menu was closed.
    setOpened(channel);
    if (!(await open(message))) setOpened(null);
  };

  return (
    <>
      <Section title={title}>
        <TextField
          label="Subject"
          value={message.subject}
          onChangeText={(subject) => setMessage({ ...message, subject })}
        />
        <TextField
          label="Message"
          value={message.body}
          onChangeText={(body) => setMessage({ ...message, body })}
          multiline
        />
        {isPostexUnknown ? (
          <Line tone="muted">
            To write to PostEx from here, save its full WhatsApp number or its email in the settings
            of the web dashboard.
          </Line>
        ) : null}
      </Section>
      {opened ? afterwards(opened) : null}
      {ways.map((way, index) => (
        <Button
          key={way.channel}
          label={way.label}
          variant={index === 0 && !opened ? 'primary' : 'secondary'}
          disabled={!ready}
          onPress={() => void send(way)}
        />
      ))}
    </>
  );
}
