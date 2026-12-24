import { render, screen } from '@testing-library/react-native';

import { inkColors, InkProvider } from '@/shared/theme';

import { StageProgress } from '../StageProgress';

const hidden = { includeHiddenElements: true };
const names = ['Confirmed', 'Booked', 'On the way', 'Delivered'];

const show = (stage: string) =>
  render(
    <InkProvider value>
      <StageProgress stage={stage} />
    </InkProvider>,
  );

describe('StageProgress', () => {
  it.each([
    ['to_confirm', []],
    ['to_book', ['Confirmed']],
    ['to_fulfill', ['Confirmed', 'Booked']],
    ['in_transit', ['Confirmed', 'Booked', 'On the way']],
    ['delivered', names],
  ])('marks what is behind an order at %s', async (stage, done) => {
    await show(stage);

    for (const name of names) {
      const color = done.includes(name) ? inkColors.text : inkColors.textMuted;
      expect(screen.getByText(name, hidden)).toHaveStyle({ color });
    }
    // The stage itself is said in words above it.
    expect(screen.queryByText('Booked')).toBeNull();
  });

  it.each(['returned', 'cancelled', 'fulfilled', 'added_later'])(
    'shows no way to the customer for %s',
    async (stage) => {
      await show(stage);

      expect(screen.queryByText('Delivered', hidden)).toBeNull();
    },
  );
});
