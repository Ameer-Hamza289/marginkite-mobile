import { render, screen } from '@testing-library/react-native';

import { lightColors } from '@/shared/theme';

import { BarChart } from '../BarChart';

const bars = [
  { id: 'a', value: 4000, before: 2000 },
  { id: 'b', value: 0, before: 1000 },
];

describe('BarChart', () => {
  it('draws the earlier period in a colour that shows on the card', async () => {
    await render(<BarChart bars={bars} label="Sales" summary="Best day" first="1" last="2" />);

    for (const { id } of bars) {
      expect(screen.getByTestId(`before-${id}`)).toHaveStyle({
        backgroundColor: lightColors.inputBorder,
      });
    }
    // An empty bar keeps only a faint stub, so it does not pass for the earlier period.
    expect(screen.getByTestId('bar-b')).toHaveStyle({ backgroundColor: lightColors.border });
    expect(screen.getByTestId('bar-a')).toHaveStyle({ backgroundColor: lightColors.brand });
  });
});
