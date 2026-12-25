import { fireEvent, render, screen } from '@testing-library/react-native';
import { impactAsync } from 'expo-haptics';

import { Button } from '@/shared/ui';

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'light' },
  impactAsync: jest.fn(async () => {}),
}));

const press = () => fireEvent.press(screen.getByRole('button', { name: 'Confirm order' }));

afterEach(() => jest.mocked(impactAsync).mockClear());

describe('a press that is felt', () => {
  it('knocks lightly, then does what was pressed', async () => {
    const onPress = jest.fn();
    await render(<Button label="Confirm order" onPress={onPress} felt />);

    await press();

    expect(impactAsync).toHaveBeenCalledWith('light');
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('stays still for an ordinary button', async () => {
    await render(<Button label="Confirm order" onPress={jest.fn()} />);

    await press();

    expect(impactAsync).not.toHaveBeenCalled();
  });

  it('still does what was pressed on a phone without the motor', async () => {
    jest.mocked(impactAsync).mockRejectedValueOnce(new Error('No haptics here'));
    const onPress = jest.fn();
    await render(<Button label="Confirm order" onPress={onPress} felt />);

    await press();

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
