import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { type Question, questions, QuestionSheet } from '@/shared/ui';

const booking: Question = { title: 'Book #1042?', text: 'PostEx collects Rs 4,500.', yes: 'Book' };

async function show(question: Question) {
  const answers: boolean[] = [];
  await act(async () => {
    void questions.ask(question).then((yes) => answers.push(yes));
  });
  return answers;
}

const metrics = {
  frame: { x: 0, y: 0, width: 360, height: 800 },
  insets: { top: 24, right: 0, bottom: 16, left: 0 },
};

const openSheet = () =>
  render(<QuestionSheet />, {
    wrapper: ({ children }) => (
      <SafeAreaProvider initialMetrics={metrics}>{children}</SafeAreaProvider>
    ),
  });

describe('QuestionSheet', () => {
  afterEach(() => questions.current()?.answer(false));

  it('shows nothing until something is asked', async () => {
    await openSheet();

    expect(screen.queryByTestId('question')).toBeNull();
  });

  it('states the question and offers a way out', async () => {
    await openSheet();
    await show(booking);

    expect(screen.getByRole('header', { name: 'Book #1042?' })).toBeOnTheScreen();
    expect(screen.getByText('PostEx collects Rs 4,500.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
  });

  // Android first lays a modal out without the space of its bars, which made the sheet jump.
  it('takes the height of the whole screen from the start', async () => {
    await openSheet();
    await show(booking);

    expect(screen.getByTestId('question-page')).toHaveStyle({ height: metrics.frame.height });
  });

  it("takes Android's back button for a no", async () => {
    await openSheet();
    const answers = await show(booking);

    await fireEvent(screen.getByTestId('question'), 'requestClose');

    expect(answers).toEqual([false]);
    expect(questions.current()).toBeNull();
  });

  it('counts a replaced question as a no, and shows the new one', async () => {
    await openSheet();
    const answers = await show(booking);
    await show({ ...booking, title: 'Cancel #1041?' });

    expect(answers).toEqual([false]);
    expect(screen.getByRole('header', { name: 'Cancel #1041?' })).toBeOnTheScreen();
    expect(screen.queryByText('Book #1042?')).toBeNull();
  });
});
