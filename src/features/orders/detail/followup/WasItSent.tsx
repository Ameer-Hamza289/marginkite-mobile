import { Button, ErrorText, Text, useAnnounce } from '@/shared/ui';

import { Line } from '../Section';
import type { MarkFollowedUp } from './useMarkFollowedUp';
import type { Channel } from './ways';

type Props = {
  /** What the message was about, such as "#1042" or "3 parcels". */
  what: string;
  mark: MarkFollowedUp;
  channel: Channel;
  /** Why some of what the message was about is left out of the mark. */
  note?: string;
};

const question = 'Did you send it?';

/**
 * Asked under the thumb, as the phone cannot see whether a message really went out from the other app, and
 * the person comes back to the page wherever it was scrolled to.
 */
export function WasItSent({ what, mark, channel, note }: Props) {
  const { run, isPending, error } = mark;
  const failure = error
    ? `Marking ${what} as followed up may not have worked. ${error.message} You can do it again without sending the message again.`
    : undefined;
  useAnnounce(note ? `${question} ${note}` : question);

  return (
    <>
      <Text strong accessibilityRole="header">
        {question}
      </Text>
      {note ? <Line tone="warning">{note}</Line> : null}
      <Line tone="muted">{`Then mark ${what}, so that everyone sees the courier was asked. If nothing happens for 24 hours, it shows as due again.`}</Line>
      <ErrorText message={failure} />
      <Button label="Mark as followed up" loading={isPending} onPress={() => run(channel)} />
    </>
  );
}
