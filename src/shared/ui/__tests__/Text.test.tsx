import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Text } from '@/shared/ui';

const lineHeightOf = (text: string) =>
  StyleSheet.flatten(screen.getByText(text).props.style).lineHeight;

describe('Text', () => {
  it('spaces the lines of text that is read', async () => {
    await render(<Text size="body">Booked with PostEx</Text>);

    expect(lineHeightOf('Booked with PostEx')).toBe(24);
  });

  // Android enlarges a fixed line less than its letters, which cuts off the tail of a "g".
  it.each(['heading', 'title', 'display'] as const)(
    'leaves the height of a line to the typeface for a %s',
    async (size) => {
      await render(<Text size={size}>Tracking</Text>);

      expect(lineHeightOf('Tracking')).toBeUndefined();
    },
  );
});
