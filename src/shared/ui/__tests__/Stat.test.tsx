import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Stat } from '@/shared/ui';

const widthAskedBy = (name: string) =>
  Number(StyleSheet.flatten(screen.getByLabelText(name).props.style).flexBasis);

describe('Stat', () => {
  // Set in bold at this size, "Rs 1,234,567" is 122 points wide. With less it breaks in two.
  it('asks for the room its amount needs, and so moves below another figure without it', async () => {
    await render(
      <>
        <Stat label="Total revenue" value="Rs 1,234,567" />
        <Stat label="Return rate" value="13%" />
      </>,
    );

    const { fontScale } = jest.requireActual('react-native').Dimensions.get('window');
    expect(widthAskedBy('Total revenue: Rs 1,234,567')).toBeGreaterThanOrEqual(122 * fontScale);
    // Both still fit in a card on a phone 320 points wide.
    const both = widthAskedBy('Total revenue: Rs 1,234,567') + widthAskedBy('Return rate: 13%');
    expect(both + 16).toBeLessThanOrEqual(254 * fontScale);
  });
});
