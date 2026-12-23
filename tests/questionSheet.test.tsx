import { fireEvent, screen, waitFor } from './support/app';
import { action, newOrder, open, press } from './support/orderActions';

const pressYes = () => fireEvent.press(screen.getByTestId('question-yes'));

/** The phone says when the sheet is in sight. The clock then stands still until it is moved. */
async function comesIntoSight() {
  const now = Date.now();
  jest.spyOn(Date, 'now').mockReturnValue(now);
  await fireEvent(screen.getByTestId('question'), 'show');
  return { wait: (ms: number) => jest.spyOn(Date, 'now').mockReturnValue(now + ms) };
}

async function askToCancel() {
  const cancel = action('cancel', { results: ['Shopify order cancelled'], pending: false });
  await open('/order/1042/cancel', newOrder, cancel.handler);
  await press('Cancel #1042');
  await screen.findByTestId('question-yes');
  return cancel.sent;
}

describe('the question before a change', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sends the change once the person agrees', async () => {
    const sent = await askToCancel();
    expect(sent).toHaveLength(0);

    (await comesIntoSight()).wait(500);
    await pressYes();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(screen.queryByTestId('question-yes')).toBeNull();
  });

  it('does not take the second tap of a double tap for a yes', async () => {
    const sent = await askToCancel();

    await pressYes();
    (await comesIntoSight()).wait(499);
    await pressYes();

    expect(screen.getByTestId('question-yes')).toBeOnTheScreen();
    expect(sent).toHaveLength(0);
  });

  it.each(['question-no', 'question-behind'])('sends nothing after a press on %s', async (id) => {
    const sent = await askToCancel();

    await fireEvent.press(screen.getByTestId(id, { includeHiddenElements: true }));

    await waitFor(() => expect(screen.queryByTestId('question-yes')).toBeNull());
    expect(await screen.findByRole('button', { name: 'Cancel #1042' })).toBeEnabled();
    expect(sent).toHaveLength(0);
  });
});
