import { Button, ErrorText } from '@/shared/ui';

import { Line, Section } from '../Section';
import type { MarkFollowedUp } from './useMarkFollowedUp';
import type { Channel } from './ways';

type Props = {
  /** What the message was about, such as "#1042" or "3 parcels". */
  what: string;
  mark: MarkFollowedUp;
  channel: Channel;
};

/** Asked on the page, as the phone cannot see whether a message really went out from the other app. */
export function WasItSent({ what, mark, channel }: Props) {
  const { run, isPending, error } = mark;
  const failure = error
    ? `Marking ${what} as followed up may not have worked. ${error.message} You can do it again without sending the message again.`
    : undefined;

  return (
    <Section title="Did you send it?">
      <Line>{`Then mark ${what}, so that everyone sees the courier was asked. What nothing happens with for 24 hours shows as due again.`}</Line>
      <ErrorText message={failure} />
      <Button label="Mark as followed up" loading={isPending} onPress={() => run(channel)} />
    </Section>
  );
}
