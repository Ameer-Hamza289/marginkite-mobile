import { useState } from 'react';

import { useToken } from '@/features/auth';
import { type Page, savingProblem } from '@/features/business';
import { useOneAtATime } from '@/shared/api';
import { Button, ErrorText, questions, Text, useAnnounce } from '@/shared/ui';

import { type Costing, sendCosts } from './api';
import { countUnsent } from './words';

/** Tells Shopify every cost that it has otherwise, for its own reports. */
export function SendCosts({ page }: { page: Page<Costing> }) {
  const token = useToken();
  const [sent, setSent] = useState<number>();
  const sending = useOneAtATime(async () => {
    setSent(undefined);
    try {
      return await sendCosts(token);
    } finally {
      await page.readAgain();
    }
  });
  const news =
    sent === undefined
      ? undefined
      : `Shopify now has ${sent === 1 ? '1 cost' : `${sent} costs`} from here.`;
  useAnnounce(news);

  const count = countUnsent(page.data.rows);
  const what = count === 1 ? '1 cost' : `${count} costs`;
  const send = async () => {
    const isSure = await questions.ask({
      title: `Send ${what} to Shopify?`,
      text: 'Shopify’s “Cost per item” becomes the total cost saved here, so that its profit reports match. No price changes.',
      yes: 'Send',
    });
    if (isSure) sending.run(undefined, ({ updated }) => setSent(updated));
  };
  if (!page.canChange) return null;
  return (
    <>
      <ErrorText message={savingProblem(sending.error)} />
      {news ? <Text color="brand">{news}</Text> : null}
      {count ? (
        <Button
          label={`Send ${what} to Shopify`}
          variant="secondary"
          loading={sending.isPending}
          disabled={page.isOutdated}
          onPress={() => void send()}
        />
      ) : null}
    </>
  );
}
