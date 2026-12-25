import { Dimensions } from 'react-native';
import { render, screen, within } from '@testing-library/react-native';

import { TickRow } from '@/shared/ui';

async function showWithTextSize(fontScale: number) {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 320, height: 640, scale: 2, fontScale });
  await render(<TickRow title="#1042" value="Rs 4,500" ticked onToggle={jest.fn()} />);
  return within(screen.getByTestId('tick-row-words'));
}

describe('TickRow', () => {
  afterEach(() => jest.restoreAllMocks());

  it('shows the value at the end of the row', async () => {
    const words = await showWithTextSize(1);

    expect(words.queryByText('Rs 4,500')).toBeNull();
    expect(screen.getByText('Rs 4,500')).toBeOnTheScreen();
  });

  it('shows the value below the words with large text, so that it does not squeeze them', async () => {
    const words = await showWithTextSize(2);

    expect(words.getByText('Rs 4,500')).toBeOnTheScreen();
    expect(screen.getAllByText('Rs 4,500')).toHaveLength(1);
  });
});
